import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { startTestApp } from './helpers/testApp.js';

const PASSWORD = 'first-password';
let testApp;
let User;
let Website;

before(async () => {
  testApp = await startTestApp();
  ({ User } = await import('../src/models/user.model.js'));
  ({ Website } = await import('../src/models/website.model.js'));
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());

async function signup(email, role = 'user') {
  const agent = request.agent(testApp.app);
  const res = await agent.post('/api/auth/signup').send({ name: 'Asha', email, password: PASSWORD });
  const { id } = res.body.user;
  await User.updateOne({ _id: id }, { role });
  const call = (method, path, body) =>
    agent[method](`/api${path}`).set('Authorization', `Bearer ${res.body.accessToken}`).send(body);
  return { id, call };
}

test('only admins can use the admin panel', async () => {
  const user = await signup('user@example.com');
  assert.equal((await request(testApp.app).get('/api/admin/users')).status, 401);
  assert.equal((await user.call('get', '/admin/users')).status, 403);
  assert.equal((await user.call('patch', `/admin/users/${user.id}`, { isDisabled: true })).status, 403);
});

test('nobody can sign up as an admin', async () => {
  const res = await request(testApp.app)
    .post('/api/auth/signup')
    .send({ name: 'Asha', email: 'a@example.com', password: PASSWORD, role: 'admin', plan: 'business' });
  assert.equal(res.body.user.role, 'user');
  assert.equal(res.body.user.plan, 'free');
});

test('the list shows users in pages, without any secrets', async () => {
  const admin = await signup('admin@example.com', 'admin');
  await User.create(Array.from({ length: 20 }, (_, i) => ({ name: 'U', email: `u${i}@example.com`, passwordHash: 'secret-hash' })));
  await Website.create({ user: admin.id, url: 'https://site.test/', nextRunAt: new Date() });
  const first = (await admin.call('get', '/admin/users')).body;
  const second = (await admin.call('get', '/admin/users?page=2')).body;
  assert.equal(first.users.length, 20);
  assert.equal(first.pageCount, 2);
  assert.deepEqual(second.users.map(({ email, websiteCount }) => [email, websiteCount]), [['admin@example.com', 1]]);
  assert.ok(!/secret-hash|passwordHash|stripe/i.test(JSON.stringify(first)));
  assert.equal((await admin.call('get', '/admin/users?page=0')).status, 400);
});

test('a disabled user is locked out at once, and can log in again when enabled', async () => {
  const admin = await signup('admin@example.com', 'admin');
  const user = await signup('user@example.com');
  const login = () => request(testApp.app).post('/api/auth/login').send({ email: 'user@example.com', password: PASSWORD });
  const setDisabled = (isDisabled) => admin.call('patch', `/admin/users/${user.id}`, { isDisabled });

  assert.equal((await setDisabled(true)).status, 204);
  assert.equal((await user.call('get', '/websites')).status, 401);
  assert.equal((await login()).status, 403);
  assert.equal((await setDisabled(false)).status, 204);
  assert.equal((await user.call('post', '/auth/refresh')).status, 401);
  assert.equal((await login()).status, 200);
  assert.equal((await setDisabled('yes')).status, 400);
});

test('admins cannot be disabled', async () => {
  const admin = await signup('admin@example.com', 'admin');
  assert.equal((await admin.call('patch', `/admin/users/${admin.id}`, { isDisabled: true })).status, 403);
  assert.equal((await admin.call('patch', '/admin/users/6b361d3511c20a9857210463', { isDisabled: true })).status, 404);
});
