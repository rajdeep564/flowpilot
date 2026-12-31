import assert from 'node:assert/strict';
import { after, before, beforeEach, mock, test } from 'node:test';
import { startTestApp } from './helpers/testApp.js';

const MINUTE = 60 * 1000;
const later = (minutes) => new Date(Date.now() + minutes * MINUTE);
const page = { url: 'https://site.test/', title: '', h1Count: 1, wordCount: 300, responseTimeMs: 1, sizeBytes: 1, imagesWithoutAlt: 0 };
const crawlWith = (changes) => async () => ({
  url: page.url, isHttps: true, linksChecked: 0, brokenLinks: [], pages: [{ ...page, ...changes }],
});
const suggestion = { category: 'seo', priority: 'high', title: 'Add a title', action: 'Write one.' };
const answer = { summary: 'Mostly fine.', suggestions: [suggestion] };

let testApp;
let User;
let Website;
let AuditRun;
let AiError;
let runNextAudit;
let runNextSuggestion;

before(async () => {
  testApp = await startTestApp();
  ({ User } = await import('../src/models/user.model.js'));
  ({ Website } = await import('../src/models/website.model.js'));
  ({ AuditRun } = await import('../src/models/auditRun.model.js'));
  ({ AiError } = await import('../src/integrations/gemini.js'));
  ({ runNextAudit } = await import('../src/services/audit.service.js'));
  ({ runNextSuggestion } = await import('../src/services/suggestion.service.js'));
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());

async function createWebsite(plan = 'pro') {
  const user = await User.create({ name: 'A', email: 'a@example.com', passwordHash: 'secret-hash', plan });
  return Website.create({ user, url: page.url, nextRunAt: later(60) });
}
async function audit(website, changes) {
  const { _id } = await AuditRun.create({ website, trigger: 'manual' });
  await runNextAudit({ crawl: crawlWith(changes) });
  return _id;
}
const loadAi = async (id) => (await AuditRun.findById(id)).ai;

test('a paid plan gets suggestions from the report, without any user details', async () => {
  const id = await audit(await createWebsite());
  assert.equal((await loadAi(id)).status, 'pending');
  const generate = mock.fn(async () => answer);
  await runNextSuggestion({ generate });

  const { input } = generate.mock.calls[0].arguments[0];
  assert.equal(JSON.parse(input).overallScore, (await AuditRun.findById(id)).report.overallScore);
  assert.ok(!/a@example|secret-hash/.test(input));
  const ai = await loadAi(id);
  assert.equal(ai.status, 'completed');
  assert.deepEqual(ai.suggestions, [suggestion]);
});

test('the AI sees real PageSpeed results, and never sample ones', async () => {
  for (const isSample of [true, false]) {
    await testApp.clear();
    const id = await audit(await createWebsite());
    await AuditRun.updateOne({ _id: id }, { 'report.pageSpeed': { isSample, score: 40, metrics: [] } });
    const generate = mock.fn(async () => answer);
    await runNextSuggestion({ generate });
    const { input } = generate.mock.calls[0].arguments[0];
    assert.equal(JSON.parse(input).pageSpeed?.score, isSample ? undefined : 40);
  }
});

test('the Free plan never uses the AI', async () => {
  const id = await audit(await createWebsite('free'));
  const generate = mock.fn(async () => answer);
  assert.equal(await runNextSuggestion({ generate }), false);
  assert.equal(generate.mock.callCount(), 0);
  assert.equal(await loadAi(id), undefined);
});

test('the same issues reuse the last answer, and new issues ask again', async () => {
  const website = await createWebsite();
  const generate = mock.fn(async () => answer);
  await audit(website);
  await runNextSuggestion({ generate });
  const second = await audit(website, { responseTimeMs: 50 });
  await runNextSuggestion({ generate });
  assert.equal(generate.mock.callCount(), 1);
  assert.deepEqual((await loadAi(second)).suggestions, [suggestion]);

  await audit(website, { h1Count: 0 });
  await runNextSuggestion({ generate });
  assert.equal(generate.mock.callCount(), 2);
});

test('an AI limit keeps the report and is retried later', async () => {
  const id = await audit(await createWebsite());
  await runNextSuggestion({ generate: async () => { throw new AiError('The free AI limit has been reached'); } });
  const run = await AuditRun.findById(id);
  assert.equal(run.status, 'completed');
  assert.ok(run.report);
  assert.equal(run.ai.status, 'pending');
  assert.ok(run.ai.nextAttemptAt > new Date());

  assert.equal(await runNextSuggestion({ generate: async () => answer }), false);
  assert.equal(await runNextSuggestion({ generate: async () => answer, now: later(2) }), true);
  assert.equal((await loadAi(id)).status, 'completed');
});

test('it gives up after 5 attempts, and at once on a permanent problem', async () => {
  const website = await createWebsite();
  const first = await audit(website);
  const fail = async () => { throw new AiError('busy'); };
  for (let hours = 0; hours < 8; hours += 1) await runNextSuggestion({ generate: fail, now: later(hours * 180) });
  assert.equal((await loadAi(first)).status, 'failed');
  assert.equal((await loadAi(first)).attempts, 5);

  const second = await audit(website);
  await runNextSuggestion({ generate: async () => { throw new AiError('no key', { isTemporary: false }); } });
  assert.equal((await loadAi(second)).status, 'failed');
});

test('unusable answers are never saved', async () => {
  const id = await audit(await createWebsite());
  for (const [index, bad] of [null, {}, { summary: 'x' }, { summary: 'x', suggestions: [{ category: 'hacking' }] }].entries()) {
    await runNextSuggestion({ generate: async () => bad, now: later(index * 180) });
    assert.equal((await loadAi(id)).status, 'pending');
  }
  const mixed = { summary: 'x', suggestions: [{ category: 'seo' }, { ...suggestion, extra: 1 }] };
  await runNextSuggestion({ generate: async () => mixed, now: later(1000) });
  assert.deepEqual((await loadAi(id)).suggestions, [suggestion]);
});

test('two workers never ask the AI twice for one report', async () => {
  await audit(await createWebsite());
  const generate = mock.fn(async () => answer);
  await Promise.all([runNextSuggestion({ generate }), runNextSuggestion({ generate })]);
  assert.equal(generate.mock.callCount(), 1);
});

test('the second model takes over when the first reaches its limit', async () => {
  const { env } = await import('../src/config/env.js');
  env.geminiApiKey = 'test-key';
  const { generateJson } = await import('../src/integrations/gemini.js');
  const reply = { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] };
  const fakeFetch = mock.method(globalThis, 'fetch', async (url) =>
    url.includes('3.5') ? new Response('{}', { status: 429 }) : Response.json(reply));
  try {
    assert.deepEqual(await generateJson({ instructions: '', input: '', schema: {} }), answer);
    assert.equal(fakeFetch.mock.callCount(), 2);
    fakeFetch.mock.mockImplementation(async () => new Response('bad key', { status: 400 }));
    await assert.rejects(generateJson({}), (error) => error.isTemporary === false);
  } finally {
    fakeFetch.mock.restore();
  }
});
