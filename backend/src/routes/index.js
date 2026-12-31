import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import billingRoutes from './billing.routes.js';
import websiteRoutes from './website.routes.js';

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));
router.use('/admin', adminRoutes);
router.use('/auth', authRoutes);
router.use('/billing', billingRoutes);
router.use('/websites', websiteRoutes);

export default router;
