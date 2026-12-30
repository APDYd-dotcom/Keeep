import { describe, expect, it } from 'vitest';
import { useTestApp } from './helpers';

const app = useTestApp();

describe('collections', () => {
  it('creates, lists with counts, renames, and blocks duplicate names', async () => {
    const { api } = await app.user();
    const created = await api.post('/collections', { name: 'Frontend', icon: '🎨', color: '#4f46e5' });
    expect(created.status).toBe(201);
    const id = created.body.collection.id;

    await api.post('/resources', { type: 'NOTE', title: 'a', collectionId: id });
    const trashed = await api.post('/resources', { type: 'NOTE', title: 'b', collectionId: id });
    await api.delete(`/resources/${trashed.body.resource.id}`);

    const list = await api.get('/collections');
    expect(list.body.collections).toEqual([expect.objectContaining({ name: 'Frontend', resourceCount: 1, icon: '🎨' })]);
    expect((await api.get(`/resources?collectionId=${id}`)).body.total).toBe(1);

    expect((await api.post('/collections', { name: 'Frontend' })).body.error.code).toBe('COLLECTION_EXISTS');
    expect((await api.patch(`/collections/${id}`, { name: 'Front-end' })).body.collection.name).toBe('Front-end');
  });

  it('validates input', async () => {
    const { api } = await app.user();
    expect((await api.post('/collections', { name: '' })).status).toBe(400);
    expect((await api.post('/collections', { name: 'x', color: 'red' })).status).toBe(400);
    expect((await api.post('/collections', { name: 'x'.repeat(61) })).status).toBe(400);
  });

  it('deleting a collection keeps its resources', async () => {
    const { api } = await app.user();
    const id = (await api.post('/collections', { name: 'Temp' })).body.collection.id;
    const rid = (await api.post('/resources', { type: 'NOTE', title: 'keep me', collectionId: id })).body.resource.id;
    expect((await api.delete(`/collections/${id}`)).status).toBe(204);
    expect((await api.get(`/resources/${rid}`)).body.resource.collectionId).toBeNull();
  });

  it("is isolated per user (same names allowed, foreign ids 404)", async () => {
    const a = await app.user();
    const b = await app.user();
    const id = (await a.api.post('/collections', { name: 'Shared name' })).body.collection.id;
    expect((await b.api.post('/collections', { name: 'Shared name' })).status).toBe(201);
    expect((await b.api.patch(`/collections/${id}`, { name: 'pwned' })).status).toBe(404);
    expect((await b.api.delete(`/collections/${id}`)).status).toBe(404);
    expect((await b.api.get('/collections')).body.collections).toHaveLength(1);
  });
});

describe('tags', () => {
  it('lists tags by usage, excluding trashed resources from counts', async () => {
    const { api } = await app.user();
    await api.post('/resources', { type: 'NOTE', title: 'a', tags: ['vue', 'css'] });
    await api.post('/resources', { type: 'NOTE', title: 'b', tags: ['vue'] });
    const t = await api.post('/resources', { type: 'NOTE', title: 'c', tags: ['css'] });
    await api.delete(`/resources/${t.body.resource.id}`);

    const { tags } = (await api.get('/tags')).body;
    expect(tags.map((x: { name: string; resourceCount: number }) => [x.name, x.resourceCount])).toEqual([
      ['vue', 2],
      ['css', 1],
    ]);
  });

  it('renames a tag and keeps search in sync', async () => {
    const { api } = await app.user();
    await api.post('/resources', { type: 'NOTE', title: 'note', tags: ['js'] });
    const tag = (await api.get('/tags')).body.tags[0];
    const res = await api.patch(`/tags/${tag.id}`, { name: 'JavaScript' });
    expect(res.body).toMatchObject({ tag: { name: 'javascript' }, mergedInto: null });
    expect((await api.get('/search?q=javascript')).body.total).toBe(1);
    expect((await api.get('/resources?tag=js')).body.total).toBe(0);
  });

  it('merges when renaming onto an existing tag', async () => {
    const { api } = await app.user();
    await api.post('/resources', { type: 'NOTE', title: 'a', tags: ['js'] });
    await api.post('/resources', { type: 'NOTE', title: 'b', tags: ['javascript'] });
    await api.post('/resources', { type: 'NOTE', title: 'c', tags: ['js', 'javascript'] });
    const tags = (await api.get('/tags')).body.tags as { id: string; name: string }[];
    const js = tags.find((t) => t.name === 'js')!;
    const target = tags.find((t) => t.name === 'javascript')!;

    const res = await api.patch(`/tags/${js.id}`, { name: 'javascript' });
    expect(res.body).toMatchObject({ mergedInto: target.id, tag: { name: 'javascript', resourceCount: 3 } });
    expect((await api.get('/tags')).body.tags).toHaveLength(1);
  });

  it('deletes a tag from all resources; isolated per user', async () => {
    const a = await app.user();
    const b = await app.user();
    await a.api.post('/resources', { type: 'NOTE', title: 'a', tags: ['old'] });
    const tag = (await a.api.get('/tags')).body.tags[0];

    expect((await b.api.patch(`/tags/${tag.id}`, { name: 'x' })).status).toBe(404);
    expect((await b.api.delete(`/tags/${tag.id}`)).status).toBe(404);
    expect((await a.api.delete(`/tags/${tag.id}`)).status).toBe(204);
    expect((await a.api.get('/resources')).body.items[0].tags).toEqual([]);
    expect((await a.api.get('/search?q=old')).body.total).toBe(0);
  });
});
