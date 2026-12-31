import { env } from '../config/env.js';
import { PAID_STATUSES, PLAN_LIMITS, PLAN_PRICES, PLANS } from '../config/constants.js';
import { payments } from '../integrations/stripe.js';
import * as userRepository from '../repositories/user.repository.js';
import * as websiteRepository from '../repositories/website.repository.js';
import { AppError, toAppError } from '../utils/appError.js';
import { alertPaymentFailed } from './alert.service.js';
import { applyPlanLimits } from './planLimit.service.js';

const MAX_SYNC_ATTEMPTS = 10;
const PAYMENT_FAILED = 'past_due';
const ENDED_STATUSES = ['canceled', 'incomplete', 'incomplete_expired'];
const BILLING_PAGE = `${env.clientUrl}/billing`;
// Tells the billing page to ask Stripe for the newest state.
const RETURN_URL = `${BILLING_PAGE}?updated=1`;

const PLAN_LIST = Object.values(PLANS).map((id) => ({
  id,
  price: PLAN_PRICES[id],
  // JSON has no Infinity, so null means unlimited.
  websites: Number.isFinite(PLAN_LIMITS[id].websites) ? PLAN_LIMITS[id].websites : null,
  schedule: PLAN_LIMITS[id].schedules.at(-1),
  aiSuggestions: PLAN_LIMITS[id].aiSuggestions,
}));

function toBillingState(subscriptions) {
  const current =
    subscriptions.find(({ status }) => PAID_STATUSES.includes(status)) ??
    subscriptions.find(({ status }) => !ENDED_STATUSES.includes(status));
  if (!current) return { plan: PLANS.FREE, subscription: null };
  const { plan, ...subscription } = current;
  if (!PLAN_LIMITS[plan]) throw new Error(`Unknown plan "${plan}" on subscription ${current.id}`);
  return { plan: PAID_STATUSES.includes(current.status) ? plan : PLANS.FREE, subscription };
}

// Copies the current state from Stripe instead of trusting the contents of an
// event. Events can arrive twice, late or in the wrong order, and the result is
// still right.
async function syncCustomer(stripeCustomerId) {
  for (let attempt = 0; attempt < MAX_SYNC_ATTEMPTS; attempt += 1) {
    const user = await userRepository.findUserByStripeCustomer(stripeCustomerId);
    if (!user) return null;
    const state = toBillingState(await payments.getSubscriptions(stripeCustomerId));
    const saved = await userRepository.saveBilling(user, state);
    if (saved) {
      // Runs even when the plan is the same, to finish a sync that crashed here.
      await applyPlanLimits(saved._id);
      // Only when the state changes, so repeated webhooks send one email.
      const isNewFailure =
        saved.subscription?.status === PAYMENT_FAILED && user.subscription?.status !== PAYMENT_FAILED;
      if (isNewFailure) await alertPaymentFailed(saved);
      return saved;
    }
  }
  throw new Error(`Could not sync customer ${stripeCustomerId}`);
}

async function loadSyncedUser(userId) {
  const user = await userRepository.findUserById(userId);
  return user.stripeCustomerId ? syncCustomer(user.stripeCustomerId) : user;
}

async function toPublicBilling(user) {
  const { subscription } = user;
  return {
    plan: user.plan,
    subscription: subscription && {
      status: subscription.status,
      renewsAt: subscription.renewsAt,
      endsAt: subscription.endsAt,
    },
    websiteCount: await websiteRepository.countWebsites(user._id),
    plans: PLAN_LIST,
  };
}

export async function getBilling(userId) {
  try {
    return await toPublicBilling(await userRepository.findUserById(userId));
  } catch (error) {
    throw toAppError(error, 'Could not load your plan');
  }
}

export async function refreshBilling(userId) {
  try {
    return await toPublicBilling(await loadSyncedUser(userId));
  } catch (error) {
    throw toAppError(error, 'Could not load your plan');
  }
}

async function getCustomer(user) {
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const customer = await payments.createCustomer({
    userId: String(user._id),
    email: user.email,
    name: user.name,
  });
  await userRepository.saveStripeCustomer(user._id, customer);
  return customer;
}

// Returns the Stripe page where the user confirms the new plan. The plan itself
// only changes when Stripe reports it.
export async function changePlan(userId, plan) {
  try {
    const user = await loadSyncedUser(userId);
    const { subscription } = user;
    if (!subscription) {
      if (plan === PLANS.FREE) throw new AppError(409, 'You are already on this plan');
      const customer = await getCustomer(user);
      return await payments.createCheckout({
        customer,
        plan,
        successUrl: RETURN_URL,
        cancelUrl: BILLING_PAGE,
      });
    }
    if (subscription.status !== 'active') {
      throw new AppError(409, 'Your last payment failed. Update your card in Manage billing first');
    }
    if (subscription.endsAt) {
      throw new AppError(409, 'Your plan is set to end. Renew it in Manage billing first');
    }
    if (plan === user.plan) throw new AppError(409, 'You are already on this plan');
    const options = { customer: user.stripeCustomerId, subscription, returnUrl: RETURN_URL };
    return plan === PLANS.FREE
      ? await payments.createCancellation(options)
      : await payments.createPlanChange({ ...options, plan });
  } catch (error) {
    throw toAppError(error, 'Could not open the payment page');
  }
}

export async function openPortal(userId) {
  try {
    const user = await userRepository.findUserById(userId);
    if (!user.stripeCustomerId) throw new AppError(409, 'You have no billing details yet');
    return await payments.createPortal({ customer: user.stripeCustomerId, returnUrl: RETURN_URL });
  } catch (error) {
    throw toAppError(error, 'Could not open the billing page');
  }
}

const SYNC_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
];

// An error here gives Stripe a 500 reply, and Stripe then sends the event again.
export async function handleWebhook(body, signature) {
  let event;
  try {
    event = payments.readWebhook(body, signature);
  } catch (error) {
    throw new AppError(400, 'Invalid webhook signature', { cause: error });
  }
  try {
    const { customer } = event.data.object;
    if (SYNC_EVENTS.includes(event.type) && customer) await syncCustomer(customer);
  } catch (error) {
    throw toAppError(error, 'Could not process the webhook');
  }
}
