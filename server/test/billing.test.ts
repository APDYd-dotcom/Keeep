import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { prisma, useTestApp } from './helpers';

const app = useTestApp();
const SECRET = 'whsec_test_secret_for_tests';
const stripe = new Stripe('sk_test_dummy_for_tests');
const now = () => Math.floor(Date.now() / 1000);

let seq = 0;
function subscriptionEvent(
  type: string,
  sub: { id?: string; customer: string; status: string; userId?: string; cancelAtPeriodEnd?: boolean; periodEnd?: number },
  created = now(),
) {
  return {
    id: `evt_${++seq}`,
    object: 'event',
    type,
    created,
    data: {
      object: {
        id: sub.id ?? 'sub_1',
        object: 'subscription',
        customer: sub.customer,
        status: sub.status,
        metadata: sub.userId ? { userId: sub.userId } : {},
        cancel_at_period_end: sub.cancelAtPeriodEnd ?? false,
        cancel_at: null,
        items: { object: 'list', data: [{ id: 'si_1', current_period_end: sub.periodEnd ?? now() + 30 * 86400 }] },
      },
    },
  };
}

async function sendWebhook(event: object, { secret = SECRET, tamper = false, signature }: { secret?: string; tamper?: boolean; signature?: string } = {}) {
  const payload = JSON.stringify(event);
  const header = signature ?? stripe.webhooks.generateTestHeaderString({ payload, secret });
  const body = tamper ? payload.replace('"active"', '"trialing"') : payload;
  const res = await fetch(`${app.base()}/billing/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': header },
    body,
  });
  return { status: res.status, body: await res.json() };
}

async function proUser(customer = 'cus_1') {
  const u = await app.user();
  await prisma.user.update({ where: { id: u.id }, data: { stripeCustomerId: customer } });
  return u;
}

describe('webhook signature', () => {
  it('rejects missing, forged, wrong-secret and tampered payloads', async () => {
    const event = subscriptionEvent('customer.subscription.created', { customer: 'cus_x', status: 'active' });
    const noSig = await fetch(`${app.base()}/billing/webhook`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(event),
    });
    expect(noSig.status).toBe(400);
    expect((await sendWebhook(event, { signature: 't=1,v1=deadbeef' })).status).toBe(400);
    expect((await sendWebhook(event, { secret: 'whsec_wrong' })).status).toBe(400);
    expect((await sendWebhook(event, { tamper: true })).body.error.code).toBe('INVALID_SIGNATURE');
  });

  it('does not need a JWT and ignores unknown event types', async () => {
    const res = await sendWebhook({ id: 'evt_x', object: 'event', type: 'invoice.created', created: now(), data: { object: {} } });
    expect(res.status).toBe(200);
    expect(res.body.result).toBe('ignored');
  });
});

describe('subscription sync', () => {
  it('upgrades on an active subscription and exposes safe billing fields', async () => {
    const { id, api } = await proUser('cus_A');
    const periodEnd = now() + 10 * 86400;
    const res = await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_A', status: 'active', periodEnd }));
    expect(res.body.result).toBe('synced');

    const user = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(user).toMatchObject({ plan: 'PRO', stripeSubscriptionId: 'sub_1', subscriptionStatus: 'active', cancelAtPeriodEnd: false });
    expect(user.currentPeriodEnd?.getTime()).toBe(periodEnd * 1000);

    const me = (await api.get('/auth/me')).body.user;
    expect(me).toMatchObject({ plan: 'PRO', subscriptionStatus: 'active', hasBillingAccount: true });
    expect(me).not.toHaveProperty('stripeCustomerId');
    expect(me).not.toHaveProperty('stripeSubscriptionId');
  });

  it('finds the user by metadata when the customer is not linked yet', async () => {
    const { id } = await app.user();
    await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_new', status: 'trialing', userId: id }));
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ plan: 'PRO', stripeCustomerId: 'cus_new' });
  });

  it('keeps Pro while past_due or cancelling at period end, drops it when unpaid or deleted', async () => {
    const { id } = await proUser('cus_B');
    const plan = async () => (await prisma.user.findUniqueOrThrow({ where: { id } })).plan;
    let t = now();

    await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_B', status: 'active' }, t++));
    await sendWebhook(subscriptionEvent('customer.subscription.updated', { customer: 'cus_B', status: 'active', cancelAtPeriodEnd: true }, t++));
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ plan: 'PRO', cancelAtPeriodEnd: true });

    await sendWebhook(subscriptionEvent('customer.subscription.updated', { customer: 'cus_B', status: 'past_due' }, t++));
    expect(await plan()).toBe('PRO');
    await sendWebhook(subscriptionEvent('customer.subscription.updated', { customer: 'cus_B', status: 'unpaid' }, t++));
    expect(await plan()).toBe('FREE');
    await sendWebhook(subscriptionEvent('customer.subscription.updated', { customer: 'cus_B', status: 'active' }, t++));
    expect(await plan()).toBe('PRO');
    await sendWebhook(subscriptionEvent('customer.subscription.deleted', { customer: 'cus_B', status: 'canceled' }, t++));
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ plan: 'FREE', subscriptionStatus: 'canceled' });
  });

  it('ignores events older than the last applied one (out-of-order delivery)', async () => {
    const { id } = await proUser('cus_C');
    const t = now();
    await sendWebhook(subscriptionEvent('customer.subscription.deleted', { customer: 'cus_C', status: 'canceled' }, t));
    const late = await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_C', status: 'active' }, t - 60));
    expect(late.body.result).toBe('stale');
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).plan).toBe('FREE');
  });

  it('is idempotent for duplicate deliveries', async () => {
    const { id } = await proUser('cus_D');
    const event = subscriptionEvent('customer.subscription.created', { customer: 'cus_D', status: 'active' });
    expect((await sendWebhook(event)).status).toBe(200);
    expect((await sendWebhook(event)).status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).plan).toBe('PRO');
  });

  it('does not let an old cancelled subscription downgrade a newer active one', async () => {
    const { id } = await proUser('cus_E');
    let t = now();
    await sendWebhook(subscriptionEvent('customer.subscription.created', { id: 'sub_new', customer: 'cus_E', status: 'active' }, t++));
    const old = await sendWebhook(subscriptionEvent('customer.subscription.deleted', { id: 'sub_old', customer: 'cus_E', status: 'canceled' }, t++));
    expect(old.body.result).toBe('ignored_old_subscription');
    expect(await prisma.user.findUniqueOrThrow({ where: { id } })).toMatchObject({ plan: 'PRO', stripeSubscriptionId: 'sub_new' });
  });

  it('acknowledges events for unknown customers without changing anything', async () => {
    const res = await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_ghost', status: 'active' }));
    expect(res.status).toBe(200);
    expect(res.body.result).toBe('no_user');
  });

  it('links the customer on checkout.session.completed', async () => {
    const { id } = await app.user();
    await sendWebhook({
      id: 'evt_cs', object: 'event', type: 'checkout.session.completed', created: now(),
      data: { object: { id: 'cs_1', object: 'checkout.session', mode: 'subscription', client_reference_id: id, customer: 'cus_F' } },
    });
    expect((await prisma.user.findUniqueOrThrow({ where: { id } })).stripeCustomerId).toBe('cus_F');
  });
});

describe('downgrade keeps data', () => {
  it('a Pro user with >100 items who drops to Free keeps everything but cannot add more', async () => {
    const { id, api } = await proUser('cus_G');
    await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_G', status: 'active' }));
    await prisma.resource.createMany({ data: Array.from({ length: 120 }, (_, i) => ({ userId: id, type: 'NOTE' as const, title: `n${i}` })) });
    await sendWebhook(subscriptionEvent('customer.subscription.deleted', { customer: 'cus_G', status: 'canceled' }, now() + 1));

    expect((await api.get('/resources?pageSize=1')).body.total).toBe(120);
    expect((await api.post('/resources', { type: 'NOTE', title: 'x' })).body.error.code).toBe('PLAN_LIMIT_REACHED');
  });
});

describe('checkout and portal guards (no Stripe calls)', () => {
  it('refuses checkout for an active Pro subscriber', async () => {
    const { api } = await proUser('cus_H');
    await sendWebhook(subscriptionEvent('customer.subscription.created', { customer: 'cus_H', status: 'active' }));
    const res = await api.post('/billing/create-checkout-session', { interval: 'month' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_SUBSCRIBED');
  });

  it('refuses the portal without a billing account, and validates input', async () => {
    const { api } = await app.user();
    expect((await api.post('/billing/create-portal-session')).body.error.code).toBe('NO_BILLING_ACCOUNT');
    expect((await api.post('/billing/create-checkout-session', { interval: 'weekly' })).status).toBe(400);
    expect((await app.anon().post('/billing/create-checkout-session')).status).toBe(401);
  });
});
