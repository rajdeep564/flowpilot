import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const createLimiter = (options) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest,
    message: { message: 'Too many attempts. Please try again in 15 minutes' },
    ...options,
  });

// Slows down password guessing.
export const authLimiter = createLimiter();

// Stops one user from making our server send endless requests to other sites.
export const auditLimiter = createLimiter({ keyGenerator: (req) => req.user.id });

// Stops one user from making our server send endless requests to Stripe.
export const billingLimiter = createLimiter({ keyGenerator: (req) => req.user.id });
