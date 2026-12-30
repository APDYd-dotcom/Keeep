import type { Plan } from '@prisma/client';

export const PLAN_LIMITS: Record<Plan, { maxResources: number }> = {
  FREE: { maxResources: 100 },
  PRO: { maxResources: Number.POSITIVE_INFINITY },
};
