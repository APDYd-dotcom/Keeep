import { Router } from 'express';
import { fetchMetadata } from '../controllers/metadata.controller.js';
import { perUserRateLimit } from '../middleware/rate-limit.middleware.js';

export const metadataRouter = Router();

// Each call makes outbound requests: cap it so the API can't be used as a crawler/proxy.
metadataRouter.post('/', perUserRateLimit({ limit: 30, windowMs: 60_000 }), fetchMetadata);
