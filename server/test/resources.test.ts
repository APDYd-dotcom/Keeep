import { describe, expect, it } from 'vitest';
import { prisma, useTestApp } from './helpers';

const app = useTestApp();

describe('create', () => {
  it('derives title and source, normalizes tags', async () => {
    const { api } = await app.user();
    const res = await api.post('/resources', {
      url: 'https://www.github.com/vuejs/core/?utm_source=tw#readme',
      tags: ['Vue', ' vue ', 'Frontend'],
    });
    expect(res.status).toBe(201);
    expect(res.body.resource).toMatchObject({ title: 'github.com/vuejs/core', source: 'github', type: 'LINK' });
    expect(res.body.resource.tags.map((t: { name: string }) => t.name)).toEqual(['frontend', 'vue']);
    expect(res.body.duplicates).toEqual([]);
  });

  it('warns about duplicates without blocking', async () => {
    const { api } = await app.user();
    const first = await api.post('/resources', { url: 'https://github.com/vuejs/core' });
    const second = await api.post('/resources', { url: 'http://www.github.com/vuejs/core/' });
    expect(second.status).toBe(201);
    expect(second.body.duplicates.map((d: { id: string }) => d.id)).toEqual([first.body.resource.id]);
    const check = await api.post('/resources/check-duplicate', { url: 'https://github.com/vuejs/core?utm_medium=x' });
    expect(check.body.duplicates).toHaveLength(2);
  });

  it.each([
    [{ url: 'javascript:alert(1)', title: 'x' }, 'VALIDATION_ERROR'],
    [{ type: 'LINK', title: 'no url' }, 'URL_REQUIRED'],
    [{ type: 'PROMPT', title: 'empty' }, 'CONTENT_REQUIRED'],
    [{ type: 'NOTE', content: 'x', rating: 9 }, 'VALIDATION_ERROR'],
  ])('rejects %j', async (body, code) => {
    const { api } = await app.user();
    const res = await api.post('/resources', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(code);
  });

  it('titles prompts from their first line', async () => {
    const { api } = await app.user();
    const res = await api.post('/resources', { type: 'PROMPT', content: 'You are a strict reviewer.\nReview this.' });
    expect(res.body.resource.title).toBe('You are a strict reviewer.');
  });

  it('includes tags in the search vector', async () => {
    const { api } = await app.user();
    const { body } = await api.post('/resources', { type: 'NOTE', title: 'x', tags: ['frontend'] });
    const [row] = await prisma.$queryRaw<{ hit: boolean }[]>`
      SELECT "searchVector" @@ websearch_to_tsquery('simple','frontend') AS hit FROM "Resource" WHERE id = ${body.resource.id}::uuid`;
    expect(row?.hit).toBe(true);
  });
});

describe('list and update', () => {
  it('lists pinned first, filters by tag/type/view, pages', async () => {
    const { api } = await app.user();
    await api.post('/resources', { type: 'NOTE', title: 'a', tags: ['vue'] });
    const pinned = (await api.post('/resources', { type: 'NOTE', title: 'b', isPinned: true })).body.resource;
    await api.post('/resources', { type: 'PROMPT', content: 'c' });

    const all = await api.get('/resources');
    expect(all.body.total).toBe(3);
    expect(all.body.items[0].id).toBe(pinned.id);
    expect((await api.get('/resources?tag=vue')).body.total).toBe(1);
    expect((await api.get('/resources?type=PROMPT')).body.total).toBe(1);
    expect((await api.get('/resources?pageSize=2&page=2')).body.items).toHaveLength(1);
    expect((await api.get('/resources?pageSize=500')).status).toBe(400);
  });

  it('patches flags, status and tags; validates the merged result', async () => {
    const { api } = await app.user();
    const { body } = await api.post('/resources', { url: 'https://example.com/a', tags: ['x'] });
    const id = body.resource.id;

    const res = await api.patch(`/resources/${id}`, { isFavorite: true, status: 'IN_PROGRESS', tags: ['vue', 'ts'] });
    expect(res.body.resource).toMatchObject({ isFavorite: true, status: 'IN_PROGRESS' });
    expect(res.body.resource.tags).toHaveLength(2);
    expect((await api.get('/resources?view=favorites')).body.total).toBe(1);
    expect((await api.patch(`/resources/${id}`, { url: null })).body.error.code).toBe('URL_REQUIRED');
    expect((await api.patch(`/resources/${id}`, {})).status).toBe(400);
  });

  it('records opens without bumping updatedAt', async () => {
    const { api } = await app.user();
    const id = (await api.post('/resources', { type: 'NOTE', title: 'x' })).body.resource.id;
    const before = (await api.get(`/resources/${id}`)).body.resource;
    expect((await api.post(`/resources/${id}/open`)).status).toBe(204);
    const after = (await api.get(`/resources/${id}`)).body.resource;
    expect(after.lastOpenedAt).not.toBeNull();
    expect(after.updatedAt).toBe(before.updatedAt);
  });
});

describe('isolation between users', () => {
  it("returns 404 for another user's resource on every route", async () => {
    const a = await app.user();
    const b = await app.user();
    const id = (await a.api.post('/resources', { type: 'NOTE', title: 'secret' })).body.resource.id;

    expect((await b.api.get(`/resources/${id}`)).status).toBe(404);
    expect((await b.api.patch(`/resources/${id}`, { title: 'pwned' })).status).toBe(404);
    expect((await b.api.delete(`/resources/${id}`)).status).toBe(404);
    expect((await b.api.post(`/resources/${id}/open`)).status).toBe(404);
    expect((await b.api.post(`/resources/${id}/restore`)).status).toBe(404);
    expect((await b.api.delete(`/resources/${id}/permanent`)).status).toBe(404);
    expect((await b.api.get('/resources')).body.total).toBe(0);
    expect((await a.api.get(`/resources/${id}`)).body.resource.title).toBe('secret');
  });

  it("refuses another user's collection", async () => {
    const a = await app.user();
    const b = await app.user();
    const col = await prisma.collection.create({ data: { userId: b.id, name: 'B' } });
    const res = await a.api.post('/resources', { type: 'NOTE', title: 'x', collectionId: col.id });
    expect(res.body.error.code).toBe('COLLECTION_NOT_FOUND');
  });

  it('rejects malformed ids', async () => {
    const { api } = await app.user();
    expect((await api.get('/resources/not-a-uuid')).status).toBe(400);
  });
});

describe('trash', () => {
  it('soft-deletes, restores, and only hard-deletes from the trash', async () => {
    const { api } = await app.user();
    const id = (await api.post('/resources', { type: 'NOTE', title: 'x' })).body.resource.id;

    expect((await api.delete(`/resources/${id}/permanent`)).body.error.code).toBe('NOT_IN_TRASH');
    expect((await api.delete(`/resources/${id}`)).body.resource.isTrashed).toBe(true);
    expect((await api.get('/resources')).body.total).toBe(0);
    expect((await api.get('/resources?view=trash')).body.total).toBe(1);
    expect((await api.post(`/resources/${id}/restore`)).body.resource).toMatchObject({ isTrashed: false, trashedAt: null });

    await api.delete(`/resources/${id}`);
    expect((await api.delete(`/resources/${id}/permanent`)).status).toBe(204);
    expect((await api.get(`/resources/${id}`)).status).toBe(404);
  });

  it('empties the trash', async () => {
    const { api } = await app.user();
    for (const title of ['a', 'b']) {
      const id = (await api.post('/resources', { type: 'NOTE', title })).body.resource.id;
      await api.delete(`/resources/${id}`);
    }
    expect((await api.delete('/resources/trash')).body.deleted).toBe(2);
  });
});

describe('plan limits', () => {
  it('caps FREE at 100 items (trash included) and lifts the cap for PRO', async () => {
    const { id, api } = await app.user();
    await prisma.resource.createMany({
      data: Array.from({ length: 100 }, (_, i) => ({ userId: id, type: 'NOTE' as const, title: `n${i}`, isTrashed: i < 10 })),
    });
    const blocked = await api.post('/resources', { type: 'NOTE', title: 'one too many' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('PLAN_LIMIT_REACHED');

    await prisma.user.update({ where: { id }, data: { plan: 'PRO' } });
    expect((await api.post('/resources', { type: 'NOTE', title: 'pro' })).status).toBe(201);
  });
});
