import Stripe from 'stripe';
import { env } from '../config/env.js';

const PORTAL_APP = 'flowpilot';
let client;

export function getStripe() {
  if (!env.stripeSecretKey) throw new Error('Missing STRIPE_SECRET_KEY');
  // This project is a demo, so it must never touch real money.
  if (!env.stripeSecretKey.includes('_test_')) throw new Error('Use a Stripe TEST key');
  client ??= new Stripe(env.stripeSecretKey);
  return client;
}

export const getPriceKey = (plan) => `flowpilot_${plan}_monthly`;

export async function findPrice(plan) {
  const { data } = await getStripe().prices.list({ lookup_keys: [getPriceKey(plan)], active: true });
  return data[0];
}

export async function findPortalConfiguration() {
  const { data } = await getStripe().billingPortal.configurations.list({ active: true, limit: 100 });
  return data.find((configuration) => configuration.metadata.app === PORTAL_APP);
}

async function requireSetup(find) {
  const found = await find();
  if (!found) throw new Error('Stripe is not set up. Run: npm run stripe:setup');
  return found.id;
}

const toDate = (seconds) => (seconds ? new Date(seconds * 1000) : null);

function toSubscription(subscription) {
  const [item] = subscription.items.data;
  const periodEnd = toDate(item.current_period_end);
  const endsAt = toDate(subscription.cancel_at) ?? (subscription.cancel_at_period_end ? periodEnd : null);
  return {
    id: subscription.id,
    itemId: item.id,
    status: subscription.status,
    plan: item.price.metadata.plan,
    renewsAt: endsAt ? null : periodEnd,
    endsAt,
  };
}

// Everything the app needs from a payment provider. Another provider would only
// have to offer these same functions. Tests replace them with fakes.
export const payments = {
  // The idempotency key means two requests at once still create one customer.
  async createCustomer({ userId, email, name }) {
    const customer = await getStripe().customers.create(
      { email, name, metadata: { userId } },
      { idempotencyKey: `flowpilot-customer-${userId}` },
    );
    return customer.id;
  },

  // Newest first.
  async getSubscriptions(customer) {
    const { data } = await getStripe().subscriptions.list({ customer, status: 'all', limit: 100 });
    return data.map(toSubscription);
  },

  async createCheckout({ customer, plan, successUrl, cancelUrl }) {
    const { sessions } = getStripe().checkout;
    // Closes older checkout pages, so a second open tab cannot be paid as well.
    const open = await sessions.list({ customer, status: 'open', limit: 100 });
    await Promise.all(open.data.map(({ id }) => sessions.expire(id)));
    const session = await sessions.create({
      mode: 'subscription',
      customer,
      line_items: [{ price: await requireSetup(() => findPrice(plan)), quantity: 1 }],
      // Charges the same dollar price that the app shows.
      adaptive_pricing: { enabled: false },
      success_url: successUrl,
      cancel_url: cancelUrl,
    });
    return session.url;
  },

  // Stripe's own page for cards, invoices and cancelling. With `flow`, it opens
  // directly on one task and comes back to the app afterwards.
  async createPortal({ customer, returnUrl, flow }) {
    const session = await getStripe().billingPortal.sessions.create({
      customer,
      configuration: await requireSetup(findPortalConfiguration),
      return_url: returnUrl,
      ...(flow && {
        flow_data: { ...flow, after_completion: { type: 'redirect', redirect: { return_url: returnUrl } } },
      }),
    });
    return session.url;
  },

  async createPlanChange({ customer, subscription, plan, returnUrl }) {
    const price = await requireSetup(() => findPrice(plan));
    return payments.createPortal({
      customer,
      returnUrl,
      flow: {
        type: 'subscription_update_confirm',
        subscription_update_confirm: {
          subscription: subscription.id,
          items: [{ id: subscription.itemId, price, quantity: 1 }],
        },
      },
    });
  },

  async createCancellation({ customer, subscription, returnUrl }) {
    return payments.createPortal({
      customer,
      returnUrl,
      flow: { type: 'subscription_cancel', subscription_cancel: { subscription: subscription.id } },
    });
  },

  // Throws when the signature is wrong, so only Stripe can call the webhook.
  readWebhook(body, signature) {
    return getStripe().webhooks.constructEvent(body, signature, env.stripeWebhookSecret);
  },
};
