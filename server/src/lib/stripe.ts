import Stripe from 'stripe';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';

/** null until STRIPE_SECRET_KEY is set: billing endpoints then answer 503. */
export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

export function requireStripe(): Stripe {
  if (!stripe) throw new HttpError(503, 'Billing is not configured yet', 'BILLING_NOT_CONFIGURED');
  return stripe;
}
