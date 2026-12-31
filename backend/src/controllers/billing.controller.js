import * as billingService from '../services/billing.service.js';

export async function getOne(req, res) {
  res.json({ billing: await billingService.getBilling(req.user.id) });
}

export async function refresh(req, res) {
  res.json({ billing: await billingService.refreshBilling(req.user.id) });
}

export async function changePlan(req, res) {
  res.json({ url: await billingService.changePlan(req.user.id, req.body.plan) });
}

export async function openPortal(req, res) {
  res.json({ url: await billingService.openPortal(req.user.id) });
}

export async function webhook(req, res) {
  await billingService.handleWebhook(req.body, req.headers['stripe-signature']);
  res.json({ received: true });
}
