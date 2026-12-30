import { Router } from 'express';
import { checkout, portal } from '../controllers/billing.controller.js';
import { perUserRateLimit } from '../middleware/rate-limit.middleware.js';

// JWT-protected. The webhook is NOT here: it's mounted in app.ts with a raw body.
export const billingRouter = Router();

billingRouter.post('/create-checkout-session', perUserRateLimit({ limit: 10, windowMs: 60_000 }), checkout);
billingRouter.post('/create-portal-session', perUserRateLimit({ limit: 10, windowMs: 60_000 }), portal);
