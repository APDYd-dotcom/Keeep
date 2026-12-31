import type Stripe from 'stripe';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { requireStripe } from '../lib/stripe.js';
import { HttpError } from '../utils/http-error.js';

/** Subscription states that keep Pro access. past_due = Stripe is retrying the card. */
export const PRO_STATUSES = new Set<string>(['active', 'trialing', 'past_due']);

const billingUrl = (query = '') => `${env.CLIENT_URL}/app/billing${query}`;

async function getUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(409, 'Account not set up yet, reload the page', 'USER_NOT_SYNCED');
  return user;
}

// ---------- user-initiated ----------

export async function createCheckoutSession(userId: string, interval: 'month' | 'year') {
  const user = await getUser(userId);
  if (user.plan === 'PRO' && user.subscriptionStatus && PRO_STATUSES.has(user.subscriptionStatus)) {
    throw new HttpError(409, 'You already have Pro. Manage it from the billing portal.', 'ALREADY_SUBSCRIBED');
  }

  const stripe = requireStripe();
  const price = interval === 'year' ? env.STRIPE_PRICE_PRO_YEARLY : env.STRIPE_PRICE_PRO_MONTHLY;
  if (!price) throw new HttpError(503, `No price configured for the ${interval}ly plan`, 'BILLING_NOT_CONFIGURED');

  // One Stripe customer per user, created once (idempotency key guards double clicks).
  let customerId = user.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create(
      { email: user.email, name: user.name ?? undefined, metadata: { userId } },
      { idempotencyKey: `customer-${userId}` },
    );
    await prisma.user.updateMany({ where: { id: userId, stripeCustomerId: null }, data: { stripeCustomerId: customer.id } });
    customerId = (await getUser(userId)).stripeCustomerId ?? customer.id;
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    client_reference_id: userId,
    line_items: [{ price, quantity: 1 }],
    allow_promotion_codes: true,
    subscription_data: { metadata: { userId } },
    success_url: billingUrl('?checkout=success'),
    cancel_url: billingUrl('?checkout=cancel'),
  });
  if (!session.url) throw new HttpError(502, 'Stripe did not return a checkout URL', 'CHECKOUT_FAILED');
  return { url: session.url };
}

export async function createPortalSession(userId: string) {
  const user = await getUser(userId);
  if (!user.stripeCustomerId) throw new HttpError(400, 'No billing account yet', 'NO_BILLING_ACCOUNT');
  const session = await requireStripe().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: billingUrl(),
  });
  return { url: session.url };
}

// ---------- webhook ----------

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : (v?.id ?? null));

/**
 * Mirrors a Stripe subscription onto the user. Idempotent and order-safe:
 * - events older than the last applied one are ignored (Stripe doesn't guarantee order)
 * - a non-active event for an OLD subscription never downgrades a user who has a newer one
 */
export async function syncSubscription(sub: Stripe.Subscription, eventCreated: number) {
  const customerId = idOf(sub.customer);
  const metaUserId = sub.metadata?.userId;
  const user = await prisma.user.findFirst({
    where: { OR: [...(customerId ? [{ stripeCustomerId: customerId }] : []), ...(metaUserId ? [{ id: metaUserId }] : [])] },
  });
  if (!user) {
    console.warn(`[billing] no user for subscription ${sub.id} (customer ${customerId})`);
    return 'no_user' as const;
  }

  const isPro = PRO_STATUSES.has(sub.status);
  if (user.stripeSubscriptionId && user.stripeSubscriptionId !== sub.id && !isPro) {
    return 'ignored_old_subscription' as const;
  }

  // In current API versions the billing period lives on the subscription items.
  const periodEnd = Math.max(0, ...sub.items.data.map((item) => item.current_period_end ?? 0));
  const at = new Date(eventCreated * 1000);

  const { count } = await prisma.user.updateMany({
    // Conditional write = atomic "only if newer" even with concurrent deliveries.
    where: { id: user.id, OR: [{ billingSyncedAt: null }, { billingSyncedAt: { lte: at } }] },
    data: {
      plan: isPro ? 'PRO' : 'FREE',
      stripeCustomerId: customerId ?? user.stripeCustomerId,
      stripeSubscriptionId: sub.id,
      subscriptionStatus: sub.status,
      currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
      cancelAtPeriodEnd: sub.cancel_at_period_end || sub.cancel_at !== null,
      billingSyncedAt: at,
    },
  });
  return count ? ('synced' as const) : ('stale' as const);
}

export async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      // Links the customer if it was created during checkout. Plan changes come
      // from the subscription events, which carry the full subscription.
      const session = event.data.object;
      const customerId = idOf(session.customer);
      if (session.mode === 'subscription' && session.client_reference_id && customerId) {
        await prisma.user.updateMany({
          where: { id: session.client_reference_id, stripeCustomerId: null },
          data: { stripeCustomerId: customerId },
        });
      }
      return 'linked';
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed':
      return syncSubscription(event.data.object, event.created);
    default:
      return 'ignored';
  }
}
