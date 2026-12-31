import { Router } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listUsersRules, updateUserRules } from '../validators/admin.validator.js';

const router = Router();

router.use(requireAuth, requireAdmin);
router.get('/users', listUsersRules, validate, adminController.listUsers);
router.patch('/users/:id', updateUserRules, validate, adminController.updateUser);

export default router;
