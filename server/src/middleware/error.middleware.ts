import type { ErrorRequestHandler, RequestHandler } from 'express';
import Stripe from 'stripe';
import { ZodError, z } from 'zod';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`, 'NOT_FOUND'));
};

// Express 5 forwards rejected promises from async handlers here automatically.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: z.flattenError(err) } });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code ?? 'ERROR', message: err.message } });
    return;
  }

  // Stripe rejected the call (bad key, outage, bad price id): log details, show a generic message.
  if (err instanceof Stripe.errors.StripeError) {
    console.error(`[stripe] ${err.type}: ${err.message}`);
    res.status(502).json({ error: { code: 'BILLING_PROVIDER_ERROR', message: 'The payment provider is unavailable. Please try again later.' } });
    return;
  }

  console.error(err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      // Never leak internals in production
      message: env.NODE_ENV === 'production' ? 'Something went wrong' : String(err?.message ?? err),
    },
  });
};
