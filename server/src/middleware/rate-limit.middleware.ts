import { rateLimit } from 'express-rate-limit';
import { HttpError } from '../utils/http-error.js';

/**
 * Per-user limiter (keyed by the verified user id, so it runs after requireAuth).
 * In-memory store: fine for one instance. Use a Redis store if you scale out.
 */
export function perUserRateLimit({ limit, windowMs }: { limit: number; windowMs: number }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => req.auth?.userId ?? 'anonymous',
    handler: (_req, _res, next) => next(new HttpError(429, 'Too many requests, slow down a little', 'RATE_LIMITED')),
  });
}
