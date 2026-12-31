import type { RequestHandler } from 'express';
import { PLAN_LIMITS } from '../config/plans.js';
import { prisma } from '../lib/prisma.js';
import { countResources } from '../services/resource.service.js';
import { getAuth } from '../utils/auth.js';
import { HttpError } from '../utils/http-error.js';

/**
 * Blocks resource creation past the plan's item limit.
 * Note: two parallel creates at 99 items can both pass (soft limit, acceptable).
 */
export const enforceResourceLimit: RequestHandler = async (req, _res, next) => {
  const { userId } = getAuth(req);
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  if (!user) throw new HttpError(409, 'Account not set up yet, reload the page', 'USER_NOT_SYNCED');

  const { maxResources } = PLAN_LIMITS[user.plan];
  if (Number.isFinite(maxResources) && (await countResources(userId)) >= maxResources) {
    throw new HttpError(
      403,
      `The Free plan holds ${maxResources} items (trash included). Upgrade to Pro or empty your trash.`,
      'PLAN_LIMIT_REACHED',
    );
  }
  next();
};
