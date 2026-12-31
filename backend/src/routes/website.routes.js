import { Router } from 'express';
import * as websiteController from '../controllers/website.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { auditLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  addWebsiteRules,
  changeUrlRules,
  updateWebsiteRules,
  websiteIdRules,
} from '../validators/website.validator.js';

const router = Router();

router.use(requireAuth);
router.get('/', websiteController.list);
router.post('/', auditLimiter, addWebsiteRules, validate, websiteController.create);
router.get('/:id', websiteIdRules, validate, websiteController.getOne);
router.patch('/:id', updateWebsiteRules, validate, websiteController.update);
router.put('/:id/url', auditLimiter, changeUrlRules, validate, websiteController.changeUrl);
router.delete('/:id', websiteIdRules, validate, websiteController.remove);
router.post('/:id/audits', auditLimiter, websiteIdRules, validate, websiteController.audit);

export default router;
