import assert from 'node:assert/strict';
import { after, afterEach, before, beforeEach, mock, test } from 'node:test';
import request from 'supertest';
import { startTestApp } from './helpers/testApp.js';

const CUSTOMER = 'cus_1';
const WEBHOOK_SECRET = 'whsec_test';
const DAY = 24 * 60 * 60 * 1000;

let testApp;
let User;
let Website;
let AuditRun;
let payments;
let stripe;
let queueDueAudits;

before(async () => {
  process.env.STRIPE_SECRET_KEY = 'sk_test_unused';
  process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
  testApp = await startTestApp();
  ({ User } = await import('../src/models/user.model.js'));
  ({ Website } = await import('../src/models/website.model.js'));
  ({ AuditRun } = await import('../src/models/auditRun.model.js'));
  ({ queueDueAudits } = await import('../src/services/schedule.service.js'));
  const integration = await import('../src/integrations/stripe.js');
  payments = integration.payments;
  stripe = integration.getStripe();
});
after(() => testApp?.stop());
beforeEach(() => testApp.clear());
afterEach(() => mock.restoreAll());

async function signup(data) {
  const res = await request(testApp.app)
    .post('/api/auth/signup')
    .send({ name: 'Asha', email: 'asha@example.com', password: 'first-password' });
  const { id } = res.body.user;
  if (data) await User.updateOne({ _id: id }, data);
  const call = (method, path, body) =>
    request(testApp.app)[method](`/api${path}`).set('Authorization', `Bearer ${res.body.accessToken}`).send(body);
  return { id, call, load: () => User.findById(id) };
}

const subscription = (plan, status = 'active', extra = {}) => ({
  id: 'sub_1', itemId: 'si_1', plan, status, renewsAt: new Date(Date.now() + 30 * DAY), endsAt: null, ...extra,
});
const stripeHas = (...subscriptions) => mock.method(payments, 'getSubscriptions', async () => subscriptions);

function sendWebhook(type = 'customer.subscription.updated', { customer = CUSTOMER, secret = WEBHOOK_SECRET } = {}) {
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type, data: { object: { customer } } });
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(testApp.app)
    .post('/api/billing/webhook')
    .set('content-type', 'application/json')
    .set('stripe-signature', signature)
    .send(payload);
}

const addWebsites = (user, count, data) =>
  Website.create(Array.from({ length: count }, (_, i) => ({
    user, url: `https://site${i}.test/`, createdAt: new Date(2026, 0, i + 1), nextRunAt: new Date(Date.now() + DAY), ...data,
  })));

test('a forged or unsigned webhook is refused and changes nothing', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  const fake = stripeHas(subscription('business'));
  assert.equal((await sendWebhook('invoice.paid', { secret: 'whsec_wrong' })).status, 400);
  assert.equal((await request(testApp.app).post('/api/billing/webhook').send({ type: 'invoice.paid' })).status, 400);
  assert.equal(fake.mock.callCount(), 0);
  assert.equal((await user.load()).plan, 'free');
});

test('a payment, a plan change, a failed payment and a cancellation reach the user', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  const steps = [
    ['checkout.session.completed', [subscription('pro')], 'pro'],
    ['customer.subscription.updated', [subscription('business')], 'business'],
    ['invoice.payment_failed', [subscription('business', 'past_due')], 'business'],
    ['customer.subscription.updated', [subscription('business', 'unpaid')], 'free'],
    ['customer.subscription.deleted', [subscription('business', 'canceled')], 'free'],
  ];
  for (const [type, state, plan] of steps) {
    stripeHas(...state);
    assert.equal((await sendWebhook(type)).status, 200);
    assert.equal((await user.load()).plan, plan, type);
  }
  assert.equal((await user.load()).subscription, null);
});

test('repeated and out of order webhooks always end in the state Stripe has now', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  stripeHas(subscription('pro'));
  await sendWebhook('customer.subscription.deleted');
  await sendWebhook('customer.subscription.created');
  await sendWebhook('customer.subscription.created');
  assert.equal((await user.load()).plan, 'pro');
});

test('a slow sync cannot overwrite a newer one', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  let isFirst = true;
  mock.method(payments, 'getSubscriptions', async () => {
    if (!isFirst) return [subscription('business')];
    isFirst = false;
    await sendWebhook();
    return [subscription('pro')];
  });
  assert.equal((await sendWebhook()).status, 200);
  assert.equal((await user.load()).plan, 'business');
});

test('Stripe is asked to try again when a webhook fails, and unknown customers are ignored', async () => {
  await signup({ stripeCustomerId: CUSTOMER });
  mock.method(console, 'error', () => {});
  mock.method(payments, 'getSubscriptions', async () => { throw new Error('Stripe is down'); });
  assert.equal((await sendWebhook()).status, 500);
  assert.equal((await sendWebhook('invoice.paid', { customer: 'cus_other' })).status, 200);
});

test('moving to a smaller plan pauses websites, and upgrading brings them back', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER, plan: 'business' });
  const websites = await addWebsites(user.id, 40, { schedule: 'every15min' });
  stripeHas();
  await sendWebhook('customer.subscription.deleted');

  const active = await Website.find({ isPaused: false });
  assert.deepEqual(active.map(({ url }) => url), ['https://site0.test/']);
  assert.equal(await Website.countDocuments({ schedule: 'daily' }), 40);
  await queueDueAudits(new Date(Date.now() + 2 * DAY));
  assert.equal(await AuditRun.countDocuments(), 1);

  const paused = `/websites/${websites[5]._id}`;
  assert.equal((await user.call('post', `${paused}/audits`)).status, 403);
  assert.equal((await user.call('patch', paused, { schedule: 'daily' })).status, 403);
  assert.equal((await user.call('get', paused)).body.website.isPaused, true);

  stripeHas(subscription('pro'));
  await sendWebhook();
  assert.equal(await Website.countDocuments({ isPaused: false }), 10);
  stripeHas(subscription('business'));
  await sendWebhook();
  assert.equal(await Website.countDocuments({ isPaused: false }), 40);
});

test('the server enforces the website limit of each plan', async () => {
  const user = await signup();
  await addWebsites(user.id, 1);
  const res = await user.call('post', '/websites', { url: 'example.com' });
  assert.equal(res.status, 403);
  assert.match(res.body.message, /includes 1 website\. Upgrade/);
});

test('users cannot give themselves a plan', async () => {
  const user = await signup();
  stripeHas();
  mock.method(payments, 'createCustomer', async () => CUSTOMER);
  const checkout = mock.method(payments, 'createCheckout', async () => 'https://checkout.test');
  const res = await user.call('post', '/billing/plan', { plan: 'business' });
  assert.equal(res.body.url, 'https://checkout.test');
  assert.equal(checkout.mock.calls[0].arguments[0].plan, 'business');
  assert.equal((await user.load()).plan, 'free');
  assert.equal((await user.load()).stripeCustomerId, CUSTOMER);
  assert.equal((await user.call('post', '/billing/plan', { plan: 'gold' })).status, 400);
  assert.equal((await user.call('post', '/billing/plan', { plan: 'free' })).status, 409);
  assert.equal((await request(testApp.app).get('/api/billing')).status, 401);
});

test('a subscriber changes the existing subscription and never buys a second one', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  const checkout = mock.method(payments, 'createCheckout', async () => 'checkout');
  mock.method(payments, 'createPlanChange', async () => 'change');
  mock.method(payments, 'createCancellation', async () => 'cancel');
  const change = (plan) => user.call('post', '/billing/plan', { plan });

  stripeHas(subscription('pro'));
  assert.equal((await change('business')).body.url, 'change');
  assert.equal((await change('free')).body.url, 'cancel');
  assert.equal((await change('pro')).status, 409);
  stripeHas(subscription('pro', 'active', { endsAt: new Date() }));
  assert.match((await change('business')).body.message, /set to end/);
  stripeHas(subscription('pro', 'past_due'));
  assert.match((await change('business')).body.message, /payment failed/);
  assert.equal(checkout.mock.callCount(), 0);
});

test('coming back from Stripe works even when no webhook arrived', async () => {
  const user = await signup({ stripeCustomerId: CUSTOMER });
  stripeHas(subscription('pro'));
  assert.equal((await user.call('get', '/billing')).body.billing.plan, 'free');
  const { billing } = (await user.call('post', '/billing/refresh')).body;
  assert.equal(billing.plan, 'pro');
  assert.equal(billing.plans[2].websites, null);
});

test('a failed payment emails the user once, even when webhooks repeat', async () => {
  await signup({ stripeCustomerId: CUSTOMER });
  const log = mock.method(console, 'log', () => {});
  const countAlerts = () => log.mock.calls.filter(({ arguments: [text] }) => /payment failed/.test(text)).length;
  const steps = [['active', 0], ['past_due', 1], ['past_due', 1], ['active', 1], ['past_due', 2]];
  for (const [status, alerts] of steps) {
    stripeHas(subscription('pro', status));
    await Promise.all([sendWebhook('invoice.payment_failed'), sendWebhook()]);
    assert.equal(countAlerts(), alerts, status);
  }
});
