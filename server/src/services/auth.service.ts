import type { User } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { SupabaseClaims } from '../lib/supabase-jwt.js';
import { HttpError } from '../utils/http-error.js';

/** Public shape of the user: never expose Stripe ids to the client. */
export function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    plan: user.plan,
    subscriptionStatus: user.subscriptionStatus,
    currentPeriodEnd: user.currentPeriodEnd,
    cancelAtPeriodEnd: user.cancelAtPeriodEnd,
    hasBillingAccount: user.stripeCustomerId !== null,
    createdAt: user.createdAt,
  };
}
export type PublicUser = ReturnType<typeof toPublicUser>;

/**
 * Idempotent: creates the app user on first sign-in, refreshes email/profile after.
 * The id and email come from the verified JWT, never from the request body.
 */
export async function syncUser(claims: SupabaseClaims): Promise<PublicUser> {
  if (!claims.email) throw new HttpError(400, 'Token has no email', 'EMAIL_REQUIRED');

  const meta = claims.user_metadata ?? {};
  const name = meta.full_name ?? meta.name ?? null;
  const avatarUrl = meta.avatar_url ?? null;

  const user = await prisma.user.upsert({
    where: { id: claims.sub },
    create: { id: claims.sub, email: claims.email, name, avatarUrl },
    // Keep a name the user edited in-app; only fill it if empty.
    update: { email: claims.email, avatarUrl: avatarUrl ?? undefined },
  });

  if (!user.name && name) {
    return toPublicUser(await prisma.user.update({ where: { id: user.id }, data: { name } }));
  }
  return toPublicUser(user);
}

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new HttpError(404, 'User not synced yet', 'USER_NOT_SYNCED');
  return toPublicUser(user);
}
