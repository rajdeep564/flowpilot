// Creates the plans and the customer portal in a Stripe test account.
// Safe to run again: it only creates or updates what is needed.
import { PLAN_PRICES, PLANS } from '../src/config/constants.js';
import { findPortalConfiguration, findPrice, getPriceKey, getStripe } from '../src/integrations/stripe.js';

const stripe = getStripe();
const products = [];

for (const plan of [PLANS.PRO, PLANS.BUSINESS]) {
  const amount = PLAN_PRICES[plan] * 100;
  let price = await findPrice(plan);
  if (price?.unit_amount !== amount) {
    const name = `FlowPilot ${plan[0].toUpperCase()}${plan.slice(1)}`;
    price = await stripe.prices.create({
      currency: 'usd',
      unit_amount: amount,
      recurring: { interval: 'month' },
      lookup_key: getPriceKey(plan),
      transfer_lookup_key: true,
      metadata: { plan },
      ...(price ? { product: price.product } : { product_data: { name } }),
    });
  }
  products.push({ product: price.product, prices: [price.id] });
  console.log(`${plan}: $${PLAN_PRICES[plan]} a month`);
}

const settings = {
  metadata: { app: 'flowpilot' },
  features: {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    // The user keeps what they paid for until the end of the month.
    subscription_cancel: { enabled: true, mode: 'at_period_end' },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ['price'],
      proration_behavior: 'always_invoice',
      products,
    },
  },
};
const portal = await findPortalConfiguration();
if (portal) await stripe.billingPortal.configurations.update(portal.id, settings);
else await stripe.billingPortal.configurations.create(settings);
console.log('Customer portal is ready');
