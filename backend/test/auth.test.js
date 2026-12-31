import assert from 'node:assert/strict';
import { after, before, beforeEach, mock, test } from 'node:test';
import request from 'supertest';
import { startTestApp } from './helpers/testApp.js';

const account = { name: 'Asha', email: 'asha@example.com', password: 'first-password' };
let testApp;
let app;
let User;

before(async () => {
  testApp = await startTestApp();
  app = testApp.app;
  ({ User } = await import('../src/models/user.model.js'));
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());

const post = (path, body, cookie) => {
  const req = request(app).post(`/api/auth/${path}`);
  if (cookie) req.set('Cookie', cookie);
  return req.send(body);
};
const cookieOf = (res) => res.headers['set-cookie'][0].split(';')[0];
const getMe = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

test('signup hashes the password and never returns it', async () => {
  const res = await post('signup', account);
  assert.equal(res.status, 201);
  assert.match(res.headers['set-cookie'][0], /HttpOnly/);
  assert.ok(!JSON.stringify(res.body).includes('password'));
  const user = await User.findOne().select('+passwordHash');
  assert.match(user.passwordHash, /^\$2/);
});

test('signup ignores a role sent by the client', async () => {
  const res = await post('signup', { ...account, role: 'admin', plan: 'business' });
  assert.equal(res.body.user.role, 'user');
  assert.equal(res.body.user.plan, 'free');
});

test('signup rejects a duplicate email in any letter case', async () => {
  await post('signup', account);
  const res = await post('signup', { ...account, email: 'ASHA@example.com' });
  assert.equal(res.status, 409);
});

test('signup reports invalid fields', async () => {
  const res = await post('signup', { name: '', email: 'nope', password: 'short' });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.fields).sort(), ['email', 'name', 'password']);
});

test('login works, and rejects bad passwords and query objects', async () => {
  await post('signup', account);
  assert.equal((await post('login', account)).status, 200);
  assert.equal((await post('login', { ...account, password: 'wrong' })).status, 401);
  assert.equal((await post('login', { ...account, email: { $gt: '' } })).status, 400);
});

test('/me needs a valid token and blocks disabled accounts at once', async () => {
  const { accessToken } = (await post('signup', account)).body;
  assert.equal((await getMe(accessToken)).status, 200);
  assert.equal((await getMe('bad')).status, 401);
  await User.updateOne({}, { isDisabled: true });
  assert.equal((await getMe(accessToken)).status, 401);
  assert.equal((await post('login', account)).status, 403);
});

test('refresh rotates the token, and reusing an old one ends the session', async () => {
  const first = cookieOf(await post('signup', account));
  const rotated = await post('refresh', {}, first);
  assert.equal(rotated.status, 200);
  const second = cookieOf(rotated);
  assert.notEqual(first, second);
  assert.equal((await post('refresh', {}, first)).status, 401);
  assert.equal((await post('refresh', {}, second)).status, 401);
});

test('two refreshes at the same time cannot both succeed', async () => {
  const cookie = cookieOf(await post('signup', account));
  const results = await Promise.all([post('refresh', {}, cookie), post('refresh', {}, cookie)]);
  assert.equal(results.filter((res) => res.status === 200).length, 1);
});

test('logout revokes the refresh token', async () => {
  const cookie = cookieOf(await post('signup', account));
  assert.equal((await post('logout', {}, cookie)).status, 204);
  assert.equal((await post('refresh', {}, cookie)).status, 401);
});

test('password reset is single use, logs out sessions and hides unknown emails', async () => {
  const cookie = cookieOf(await post('signup', account));
  const log = mock.method(console, 'log', () => {});
  const known = await post('forgot-password', { email: account.email });
  const output = log.mock.calls.map((call) => call.arguments[0]).join();
  const unknown = await post('forgot-password', { email: 'nobody@example.com' });
  log.mock.restore();
  assert.deepEqual(known.body, unknown.body);

  const token = output.match(/token=(\w+)/)[1];
  const password = 'second-password';
  assert.equal((await post('reset-password', { token, password })).status, 200);
  assert.equal((await post('reset-password', { token, password })).status, 400);
  assert.equal((await post('refresh', {}, cookie)).status, 401);
  assert.equal((await post('login', account)).status, 401);
  assert.equal((await post('login', { ...account, password })).status, 200);
});

test('an expired reset token is rejected', async () => {
  await post('signup', account);
  const log = mock.method(console, 'log', () => {});
  await post('forgot-password', { email: account.email });
  const token = log.mock.calls[0].arguments[0].match(/token=(\w+)/)[1];
  log.mock.restore();
  await User.updateOne({}, { resetTokenExpiresAt: new Date(Date.now() - 1000) });
  assert.equal((await post('reset-password', { token, password: 'second-password' })).status, 400);
});
