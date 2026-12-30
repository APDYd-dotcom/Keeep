import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authRouter } from './auth.routes.js';
import { billingRouter } from './billing.routes.js';
import { collectionRouter } from './collection.routes.js';
import { healthRouter } from './health.routes.js';
import { metadataRouter } from './metadata.routes.js';
import { resourceRouter } from './resource.routes.js';
import { searchRouter } from './search.routes.js';
import { statsRouter } from './stats.routes.js';
import { tagRouter } from './tag.routes.js';

export const apiRouter = Router();

// Public
apiRouter.use('/health', healthRouter);

// Everything below requires a valid Supabase JWT.
// (The Stripe webhook is mounted in app.ts, before express.json() and outside this router.)
const protectedRouter = Router();
protectedRouter.use(requireAuth);
protectedRouter.use('/auth', authRouter);
protectedRouter.use('/resources', resourceRouter);
protectedRouter.use('/metadata', metadataRouter);
protectedRouter.use('/search', searchRouter);
protectedRouter.use('/collections', collectionRouter);
protectedRouter.use('/tags', tagRouter);
protectedRouter.use('/billing', billingRouter);
protectedRouter.use('/stats', statsRouter);

apiRouter.use(protectedRouter);
