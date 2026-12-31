import type { Request, Response } from 'express';
import type Stripe from 'stripe';
import { env } from '../config/env.js';
import { requireStripe } from '../lib/stripe.js';
import { checkoutSchema } from '../schemas/billing.schema.js';
import { createCheckoutSession, createPortalSession, handleStripeEvent } from '../services/billing.service.js';
import { getAuth } from '../utils/auth.js';
import { HttpError } from '../utils/http-error.js';

export async function checkout(req: Request, res: Response) {
  const { interval } = checkoutSchema.parse(req.body ?? {});
  res.json(await createCheckoutSession(getAuth(req).userId, interval));
}

export async function portal(req: Request, res: Response) {
  res.json(await createPortalSession(getAuth(req).userId));
}

/**
 * Mounted with express.raw() BEFORE express.json(): the signature is computed over
 * the exact bytes Stripe sent. Errors -> non-2xx so Stripe retries.
 */
export async function webhook(req: Request, res: Response) {
  const stripe = requireStripe();
  if (!env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, 'Webhook secret not configured', 'BILLING_NOT_CONFIGURED');

  const signature = req.headers['stripe-signature'];
  if (typeof signature !== 'string' || !Buffer.isBuffer(req.body)) {
    throw new HttpError(400, 'Missing signature', 'INVALID_SIGNATURE');
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, 'Invalid signature', 'INVALID_SIGNATURE');
  }

  const result = await handleStripeEvent(event);
  res.json({ received: true, result });
}
