import assert from 'node:assert/strict';
import { after, before, beforeEach, mock, test } from 'node:test';
import request from 'supertest';
import { startTestApp } from './helpers/testApp.js';

let testApp;
let Website;
let User;
let AuditRun;
let runNextAudit;

before(async () => {
  testApp = await startTestApp();
  ({ Website } = await import('../src/models/website.model.js'));
  ({ AuditRun } = await import('../src/models/auditRun.model.js'));
  ({ User } = await import('../src/models/user.model.js'));
  ({ runNextAudit } = await import('../src/services/audit.service.js'));
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());

async function signup(email = 'asha@example.com') {
  const res = await request(testApp.app)
    .post('/api/auth/signup')
    .send({ name: 'Asha', email, password: 'first-password' });
  const call = (method, path, body) =>
    request(testApp.app)[method](`/api/websites${path}`).set('Authorization', `Bearer ${res.body.accessToken}`).send(body);
  return { id: res.body.user.id, call };
}

const page = { url: 'https://site.test/', title: '', imagesWithoutAlt: 0, h1Count: 1, wordCount: 300, responseTimeMs: 100, sizeBytes: 100 };
const createWebsite = (user, data) =>
  Website.create({ user, url: page.url, nextRunAt: new Date(Date.now() + 86400000), ...data });
const crawlResult = { url: page.url, isHttps: true, hasRobotsTxt: true, hasSitemap: true, linksChecked: 0, brokenLinks: [], pages: [page] };

test('websites need a login', async () => {
  assert.equal((await request(testApp.app).get('/api/websites')).status, 401);
});

test('invalid, private and non-existent websites are rejected and not saved', async () => {
  const { call } = await signup();
  for (const url of ['', 'not a url', 'localhost', 'http://127.0.0.1', 'https://flowpilot-test.invalid']) {
    const res = await call('post', '', { url });
    assert.equal(res.status, 400, url);
    assert.ok(res.body.message);
  }
  assert.equal(await Website.countDocuments(), 0);
});

test('a finished audit is saved and shown', async () => {
  const { id, call } = await signup();
  const website = await createWebsite(id);
  assert.equal((await call('post', `/${website._id}/audits`)).status, 202);
  assert.equal((await call('post', `/${website._id}/audits`)).status, 409);
  await runNextAudit({ crawl: async () => crawlResult });

  const { body } = await call('get', `/${website._id}`);
  assert.equal(body.website.runs[0].status, 'completed');
  assert.ok(body.website.latestReport.issues.some((issue) => issue.id === 'no-title'));
  const list = await call('get', '');
  assert.equal(list.body.websites[0].latestRun.score, body.website.latestReport.overallScore);
});

test('a failed audit saves its reason and keeps the last good report', async () => {
  const { id, call } = await signup();
  // A private address, so the real crawler refuses it without using the network.
  const website = await createWebsite(id, { url: 'http://127.0.0.1/' });
  await call('post', `/${website._id}/audits`);
  await runNextAudit({ crawl: async () => crawlResult });
  await call('post', `/${website._id}/audits`);
  await runNextAudit();

  const result = (await call('get', `/${website._id}`)).body.website;
  assert.deepEqual(result.runs.map((run) => run.status), ['failed', 'completed']);
  assert.match(result.runs[0].failureReason, /not a public website/);
  assert.ok(result.latestReport);
});

test('the server enforces the schedule limit of each plan', async () => {
  const { id, call } = await signup();
  const website = await createWebsite(id);
  const change = (schedule) => call('patch', `/${website._id}`, { schedule });
  assert.equal((await change('hourly')).status, 403);
  assert.equal((await change('every-second')).status, 400);
  await User.updateOne({ _id: id }, { plan: 'pro' });
  assert.equal((await change('hourly')).status, 204);
  assert.equal((await change('every15min')).status, 403);
  await User.updateOne({ _id: id }, { plan: 'business' });
  assert.equal((await change('every15min')).status, 204);

  const saved = await Website.findById(website._id);
  const minutes = (saved.nextRunAt - Date.now()) / 60000;
  assert.ok(minutes > 14 && minutes <= 15);
});

test("users cannot see or audit another user's website", async () => {
  const owner = await signup();
  const other = await signup('other@example.com');
  const website = await createWebsite(owner.id);
  assert.equal((await other.call('get', `/${website._id}`)).status, 404);
  assert.equal((await other.call('post', `/${website._id}/audits`)).status, 404);
  assert.equal((await other.call('patch', `/${website._id}`, { schedule: 'daily' })).status, 404);
  assert.equal((await other.call('put', `/${website._id}/url`, { url: 'example.com' })).status, 404);
  assert.equal((await other.call('delete', `/${website._id}`)).status, 404);
  assert.equal((await other.call('get', '')).body.websites.length, 0);
  assert.equal((await owner.call('get', '/bad-id')).status, 400);
});

test('deleting a website removes its audits and resumes the next paused one', async () => {
  const { id, call } = await signup();
  const website = await createWebsite(id);
  const paused = await createWebsite(id, { url: 'https://other.test/', isPaused: true });
  await call('post', `/${website._id}/audits`);
  assert.equal((await call('delete', `/${website._id}`)).status, 204);
  assert.equal((await call('get', `/${website._id}`)).status, 404);
  assert.equal(await AuditRun.countDocuments(), 0);
  assert.equal((await Website.findById(paused._id)).isPaused, false);
});

test('an audit that was queued for a deleted website is dropped', async () => {
  const { id } = await signup();
  const website = await createWebsite(id);
  await AuditRun.create({ website, trigger: 'schedule' });
  await Website.deleteOne({ _id: website._id });
  const crawl = mock.fn();
  assert.equal(await runNextAudit({ crawl }), true);
  assert.equal(crawl.mock.callCount(), 0);
  assert.equal(await AuditRun.countDocuments(), 0);
});

test('a bad new address changes nothing', async () => {
  const { id, call } = await signup();
  const website = await createWebsite(id);
  await call('post', `/${website._id}/audits`);
  for (const url of ['', 'http://127.0.0.1', 'https://flowpilot-test.invalid']) {
    assert.equal((await call('put', `/${website._id}/url`, { url })).status, 400, url);
  }
  assert.equal((await Website.findById(website._id)).url, page.url);
  assert.equal(await AuditRun.countDocuments(), 1);
  await Website.updateOne({ _id: website._id }, { isPaused: true });
  assert.equal((await call('put', `/${website._id}/url`, { url: 'example.com' })).status, 403);
});
