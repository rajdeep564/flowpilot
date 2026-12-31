import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import { SiteError } from '../src/integrations/httpClient.js';
import { startTestApp } from './helpers/testApp.js';

const MINUTE = 60 * 1000;
const page = { url: 'https://site.test/', title: 'x', h1Count: 1, wordCount: 300, responseTimeMs: 1, sizeBytes: 1, imagesWithoutAlt: 0 };
const crawl = async () => ({ url: page.url, isHttps: true, linksChecked: 0, brokenLinks: [], pages: [page] });
const timeout = async () => {
  throw new SiteError('The website took too long to respond', { isTemporary: true });
};
const later = (minutes) => new Date(Date.now() + minutes * MINUTE);

let testApp;
let User;
let Website;
let AuditRun;
let runNextAudit;
let queueDueAudits;

before(async () => {
  testApp = await startTestApp();
  ({ User } = await import('../src/models/user.model.js'));
  ({ Website } = await import('../src/models/website.model.js'));
  ({ AuditRun } = await import('../src/models/auditRun.model.js'));
  ({ runNextAudit } = await import('../src/services/audit.service.js'));
  ({ queueDueAudits } = await import('../src/services/schedule.service.js'));
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());
afterEach(() => mock.restoreAll());

let count = 0;
async function createWebsite({ plan = 'free', isDisabled = false, ...data } = {}) {
  count += 1;
  const user = await User.create({ name: 'A', email: `u${count}@example.com`, passwordHash: 'x', plan, isDisabled });
  return Website.create({ user, url: `https://site${count}.test/`, nextRunAt: later(-1), ...data });
}
const queueRun = (website, data) => AuditRun.create({ website, trigger: 'manual', ...data });

test('a due website is queued once and moved to its next time', async () => {
  const website = await createWebsite();
  await createWebsite({ nextRunAt: later(5) });
  await Promise.all([queueDueAudits(), queueDueAudits()]);
  await queueDueAudits();

  const runs = await AuditRun.find();
  assert.equal(runs.length, 1);
  assert.equal(runs[0].trigger, 'schedule');
  const { nextRunAt } = await Website.findById(website._id);
  assert.equal(nextRunAt - website.nextRunAt, 24 * 60 * MINUTE);
});

test('a crash after queueing does not create the same scheduled run again', async () => {
  const website = await createWebsite();
  await queueDueAudits();
  await runNextAudit({ crawl });
  // As if the server stopped before it could save the next time.
  await Website.updateOne({ _id: website._id }, { nextRunAt: website.nextRunAt });
  await queueDueAudits();
  assert.equal(await AuditRun.countDocuments(), 1);
  assert.ok((await Website.findById(website._id)).nextRunAt > new Date());
});

test('missed times lead to one audit, not many', async () => {
  const website = await createWebsite({ plan: 'business', schedule: 'every15min', nextRunAt: later(-100) });
  await queueDueAudits();
  assert.equal(await AuditRun.countDocuments(), 1);
  const wait = (await Website.findById(website._id)).nextRunAt - Date.now();
  assert.ok(wait > 0 && wait <= 15 * MINUTE);
});

test('a schedule that the plan no longer allows slows down, and disabled users are skipped', async () => {
  const website = await createWebsite({ plan: 'free', schedule: 'every15min' });
  const disabled = await createWebsite({ isDisabled: true });
  await queueDueAudits();
  const { nextRunAt } = await Website.findById(website._id);
  assert.equal(nextRunAt - website.nextRunAt, 24 * 60 * MINUTE);
  assert.equal(await AuditRun.countDocuments({ website: disabled._id }), 0);
});

test('two workers never run the same audit', async () => {
  await queueRun(await createWebsite());
  const slowCrawl = mock.fn(crawl);
  await Promise.all([runNextAudit({ crawl: slowCrawl }), runNextAudit({ crawl: slowCrawl })]);
  assert.equal(slowCrawl.mock.callCount(), 1);
});

test('Business audits go first', async () => {
  await queueRun(await createWebsite());
  const business = await createWebsite({ plan: 'business' });
  await queueRun(business, { priority: 1 });
  const urls = [];
  await runNextAudit({ crawl: (url) => { urls.push(url); return crawl(); } });
  assert.deepEqual(urls, [business.url]);
});

test('temporary problems are retried with growing delays, then fail', async () => {
  const { _id } = await queueRun(await createWebsite());
  const waits = [];
  for (const minutes of [0, 1, 10]) {
    const startedAt = Date.now();
    assert.equal(await runNextAudit({ crawl: timeout, now: later(minutes) }), true);
    const run = await AuditRun.findById(_id);
    if (run.status === 'queued') waits.push(Math.round((run.nextAttemptAt - startedAt) / 1000));
  }
  assert.deepEqual(waits, [30, 120]);
  const run = await AuditRun.findById(_id);
  assert.equal(run.status, 'failed');
  assert.equal(run.attempts, 3);
  assert.match(run.failureReason, /too long/);
});

test('a retry waits for its time and can succeed', async () => {
  const { _id } = await queueRun(await createWebsite());
  await runNextAudit({ crawl: timeout });
  assert.equal(await runNextAudit({ crawl }), false);
  assert.equal(await runNextAudit({ crawl, now: later(1) }), true);
  const run = await AuditRun.findById(_id);
  assert.equal(run.status, 'completed');
  assert.equal(run.failureReason, null);
});

test('permanent problems are not retried', async () => {
  const { _id } = await queueRun(await createWebsite());
  await runNextAudit({ crawl: async () => { throw new SiteError('This domain does not exist'); } });
  const run = await AuditRun.findById(_id);
  assert.equal(run.status, 'failed');
  assert.equal(run.attempts, 1);
});

test('a crashed run is picked up again, and the old worker cannot save over it', async () => {
  const { _id } = await queueRun(await createWebsite());
  let finishOldCrawl;
  const oldWorker = runNextAudit({ crawl: () => new Promise((resolve) => { finishOldCrawl = resolve; }) });
  while (!finishOldCrawl) await new Promise((resolve) => setTimeout(resolve, 5));

  assert.equal(await runNextAudit({ crawl }), false);
  assert.equal(await runNextAudit({ crawl, now: later(6) }), true);
  const saved = await AuditRun.findById(_id);
  assert.equal(saved.status, 'completed');

  finishOldCrawl({ ...(await crawl()), isHttps: false });
  await oldWorker;
  const run = await AuditRun.findById(_id);
  assert.equal(run.report.overallScore, saved.report.overallScore);
  assert.equal(await AuditRun.countDocuments(), 1);
});

test('a run that keeps crashing the worker is stopped', async () => {
  const { _id } = await queueRun(await createWebsite(), { status: 'running', attempts: 3, lockedUntil: later(-1) });
  const unused = mock.fn(crawl);
  await runNextAudit({ crawl: unused });
  assert.equal(unused.mock.callCount(), 0);
  assert.equal((await AuditRun.findById(_id)).status, 'failed');
});

const failWith = (reason) => async () => {
  throw new SiteError(reason);
};
const countAlerts = (log) => log.mock.calls.filter(({ arguments: [text] }) => /The audit of .* failed/.test(text)).length;

test('a failed scheduled audit emails the owner once, until the website works again', async () => {
  const log = mock.method(console, 'log', () => {});
  const website = await createWebsite();
  const steps = [[failWith('It is down'), 1], [failWith('It is down'), 1], [crawl, 1], [failWith('It is down'), 2]];
  for (const [crawlResult, alerts] of steps) {
    await queueRun(website, { trigger: 'schedule' });
    await runNextAudit({ crawl: crawlResult });
    assert.equal(countAlerts(log), alerts);
  }
  assert.match(log.mock.calls[0].arguments[0], new RegExp(`To: ${website.user.email}[\\s\\S]*It is down`));
});

test('manual audits, and failures that will be retried, send no alert', async () => {
  const log = mock.method(console, 'log', () => {});
  await queueRun(await createWebsite());
  await runNextAudit({ crawl: failWith('It is down') });
  await queueRun(await createWebsite(), { trigger: 'schedule' });
  await runNextAudit({ crawl: timeout });
  assert.equal(countAlerts(log), 0);
});

test('a broken email service does not affect the audit', async () => {
  mock.method(console, 'log', () => { throw new Error('email is down'); });
  mock.method(console, 'error', () => {});
  const { _id } = await queueRun(await createWebsite(), { trigger: 'schedule' });
  assert.equal(await runNextAudit({ crawl: failWith('It is down') }), true);
  assert.equal((await AuditRun.findById(_id)).status, 'failed');
});

test('the PageSpeed result is saved with the report, and an audit works without one', async () => {
  for (const pageSpeed of [{ isSample: false, score: 73, metrics: [] }, null]) {
    const { _id } = await queueRun(await createWebsite());
    await runNextAudit({ crawl, measureSpeed: async () => pageSpeed });
    const run = await AuditRun.findById(_id);
    assert.equal(run.status, 'completed');
    assert.deepEqual(run.report.pageSpeed, pageSpeed);
  }
});
