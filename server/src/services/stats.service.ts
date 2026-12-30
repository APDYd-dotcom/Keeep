import { prisma } from '../lib/prisma.js';
import { PLAN_LIMITS } from '../config/plans.js';
import { HttpError } from '../utils/http-error.js';
import { resourceSelect, toDto } from './resource.service.js';

const DAY = 86_400_000;

export async function getStats(userId: string, tz: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true } });
  if (!user) throw new HttpError(409, 'Account not set up yet, reload the page', 'USER_NOT_SYNCED');

  const weekAgo = new Date(Date.now() - 7 * DAY);
  const active = { userId, isTrashed: false };

  const [byType, byStatus, favorites, archived, trashed, collections, tags, savedThisWeek, openedThisWeek, continueRows, daily] =
    await Promise.all([
      prisma.resource.groupBy({ by: ['type'], where: active, _count: { _all: true } }),
      prisma.resource.groupBy({ by: ['status'], where: { ...active, isArchived: false }, _count: { _all: true } }),
      prisma.resource.count({ where: { ...active, isFavorite: true } }),
      prisma.resource.count({ where: { ...active, isArchived: true } }),
      prisma.resource.count({ where: { userId, isTrashed: true } }),
      prisma.collection.count({ where: { userId } }),
      prisma.tag.count({ where: { userId, resources: { some: { resource: { isTrashed: false } } } } }),
      prisma.resource.count({ where: { ...active, createdAt: { gte: weekAgo } } }),
      prisma.resource.count({ where: { ...active, lastOpenedAt: { gte: weekAgo } } }),
      // "Pick up where you left off"
      prisma.resource.findMany({
        where: { ...active, isArchived: false, status: { in: ['IN_PROGRESS', 'REVIEW_LATER'] } },
        orderBy: [{ lastOpenedAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }],
        take: 4,
        select: resourceSelect,
      }),
      // Saves per local day for the last 7 days (zero-filled).
      prisma.$queryRaw<{ day: string; count: number }[]>`
        WITH days AS (
          SELECT generate_series(
            (now() AT TIME ZONE ${tz})::date - 6,
            (now() AT TIME ZONE ${tz})::date,
            interval '1 day'
          )::date AS day
        )
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day, count(r."id")::int AS count
        FROM days d
        LEFT JOIN "Resource" r
          ON r."userId" = ${userId}::uuid
         AND r."isTrashed" = false
         AND (r."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${tz})::date = d.day
        GROUP BY d.day
        ORDER BY d.day`,
    ]);

  const typeCounts = { LINK: 0, PROMPT: 0, NOTE: 0, SNIPPET: 0 };
  for (const row of byType) typeCounts[row.type] = row._count._all;
  const statusCounts = { NOT_STARTED: 0, IN_PROGRESS: 0, COMPLETED: 0, REVIEW_LATER: 0 };
  for (const row of byStatus) statusCounts[row.status] = row._count._all;

  const total = Object.values(typeCounts).reduce((a, b) => a + b, 0);
  const limit = PLAN_LIMITS[user.plan].maxResources;

  return {
    totals: { items: total, favorites, archived, trashed, collections, tags },
    byType: typeCounts,
    byStatus: statusCounts, // excludes archived: it's the "learning pipeline"
    thisWeek: { saved: savedThisWeek, opened: openedThisWeek },
    dailySaves: daily,
    plan: {
      name: user.plan,
      used: total + trashed, // same rule as the limit: trash counts
      limit: Number.isFinite(limit) ? limit : null,
    },
    continueLearning: continueRows.map(toDto),
  };
}
