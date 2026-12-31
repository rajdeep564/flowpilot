import { Router } from 'express';
import * as billingController from '../controllers/billing.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { billingLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { changePlanRules } from '../validators/billing.validator.js';

const router = Router();

// Called by Stripe, which proves who it is with a signature instead of a login.
router.post('/webhook', billingController.webhook);

router.use(requireAuth);
router.get('/', billingController.getOne);
router.post('/refresh', billingLimiter, billingController.refresh);
router.post('/plan', billingLimiter, changePlanRules, validate, billingController.changePlan);
router.post('/portal', billingLimiter, billingController.openPortal);

export default router;
