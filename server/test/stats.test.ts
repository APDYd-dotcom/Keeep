import { describe, expect, it } from 'vitest';
import { prisma, useTestApp } from './helpers';

const app = useTestApp();
const DAY = 86_400_000;

describe('GET /stats', () => {
  it('counts items by type/status, weekly activity and plan usage', async () => {
    const { id, api } = await app.user();
    const col = (await api.post('/collections', { name: 'C' })).body.collection.id;
    await api.post('/resources', { type: 'NOTE', title: 'a', isFavorite: true, status: 'IN_PROGRESS', tags: ['x'], collectionId: col });
    await api.post('/resources', { type: 'PROMPT', content: 'b', status: 'COMPLETED' });
    const opened = (await api.post('/resources', { url: 'https://example.com', status: 'REVIEW_LATER' })).body.resource.id;
    await api.post(`/resources/${opened}/open`);
    const archived = (await api.post('/resources', { type: 'NOTE', title: 'arch', status: 'IN_PROGRESS', isArchived: true })).body.resource.id;
    const trashed = (await api.post('/resources', { type: 'NOTE', title: 'trash', tags: ['gone'] })).body.resource.id;
    await api.delete(`/resources/${trashed}`);
    // an old item: not "this week"
    await prisma.resource.create({ data: { userId: id, type: 'SNIPPET', title: 'old', content: 'x', createdAt: new Date(Date.now() - 30 * DAY) } });

    const { status, body } = await api.get('/stats?tz=Europe/Paris');
    expect(status).toBe(200);
    expect(body.totals).toEqual({ items: 5, favorites: 1, archived: 1, trashed: 1, collections: 1, tags: 1 });
    expect(body.byType).toEqual({ LINK: 1, PROMPT: 1, NOTE: 2, SNIPPET: 1 });
    expect(body.byStatus).toEqual({ NOT_STARTED: 1, IN_PROGRESS: 1, COMPLETED: 1, REVIEW_LATER: 1 }); // archived excluded
    expect(body.thisWeek).toEqual({ saved: 4, opened: 1 }); // trashed and 30-day-old excluded
    expect(body.plan).toEqual({ name: 'FREE', used: 6, limit: 100 });

    expect(body.dailySaves).toHaveLength(7);
    expect(body.dailySaves.at(-1).count).toBe(4);
    expect(body.dailySaves.every((d: { day: string }) => /^\d{4}-\d{2}-\d{2}$/.test(d.day))).toBe(true);

    // opened item first, archived never
    const continueIds = body.continueLearning.map((r: { id: string }) => r.id);
    expect(continueIds[0]).toBe(opened);
    expect(continueIds).not.toContain(archived);
    expect(continueIds).toHaveLength(2);
  });

  it('reports no limit for Pro and validates the time zone', async () => {
    const { id, api } = await app.user();
    await prisma.user.update({ where: { id }, data: { plan: 'PRO' } });
    expect((await api.get('/stats')).body.plan).toEqual({ name: 'PRO', used: 0, limit: null });
    expect((await api.get('/stats?tz=Not/AZone')).status).toBe(400);
    expect((await api.get(`/stats?tz=${encodeURIComponent("UTC'; DROP TABLE x;--")}`)).status).toBe(400);
  });

  it('is scoped to the user', async () => {
    const a = await app.user();
    const b = await app.user();
    await a.api.post('/resources', { type: 'NOTE', title: 'a' });
    expect((await b.api.get('/stats')).body.totals.items).toBe(0);
  });
});
