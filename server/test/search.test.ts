import { beforeEach, describe, expect, it } from 'vitest';
import { type ApiClient, useTestApp } from './helpers';

const app = useTestApp();
let api: ApiClient;

const titles = (body: { items: { resource: { title: string } }[] }) => body.items.map((i) => i.resource.title);

beforeEach(async () => {
  ({ api } = await app.user());
  await api.post('/resources', {
    url: 'https://github.com/vuejs/core',
    title: 'Vue 3 Composition API deep dive',
    description: 'Réactivité et composables expliqués',
    tags: ['frontend'],
  });
  await api.post('/resources', { type: 'PROMPT', title: 'Code reviewer', content: 'You are a senior reviewer. Find bugs in this TypeScript code.' });
  await api.post('/resources', { type: 'NOTE', title: 'Docker cheatsheet', content: 'docker compose up --build', isArchived: true });
  const trashed = await api.post('/resources', { type: 'NOTE', title: 'Vue trashed note' });
  await api.delete(`/resources/${trashed.body.resource.id}`);
});

describe('GET /search', () => {
  it.each([
    ['full words', 'composition', 'Vue 3 Composition API deep dive'],
    ['accents ignored', 'reactivite', 'Vue 3 Composition API deep dive'],
    ['accented query', 'réactivité', 'Vue 3 Composition API deep dive'],
    ['prefix as you type', 'compos', 'Vue 3 Composition API deep dive'],
    ['typo in title', 'compositon', 'Vue 3 Composition API deep dive'],
    ['tags', 'frontend', 'Vue 3 Composition API deep dive'],
    ['URL words', 'vuejs', 'Vue 3 Composition API deep dive'],
    ['content', 'typescript', 'Code reviewer'],
    ['quoted phrase', '"senior reviewer"', 'Code reviewer'],
  ])('matches %s (%s)', async (_name, q, expected) => {
    const res = await api.get(`/search?q=${encodeURIComponent(q)}`);
    expect(res.status).toBe(200);
    expect(titles(res.body)).toContain(expected);
  });

  it('excludes trashed items and other users', async () => {
    expect(titles((await api.get('/search?q=vue')).body)).toEqual(['Vue 3 Composition API deep dive']);
    const other = await app.user();
    expect((await other.api.get('/search?q=vue')).body.total).toBe(0);
  });

  it('includes archived items unless asked not to', async () => {
    expect((await api.get('/search?q=docker')).body.total).toBe(1);
    expect((await api.get('/search?q=docker&includeArchived=false')).body.total).toBe(0);
  });

  it('filters by type and supports -exclusion', async () => {
    expect(titles((await api.get('/search?q=reviewer&type=NOTE')).body)).toEqual([]);
    expect((await api.get(`/search?q=${encodeURIComponent('vue -composition')}`)).body.total).toBe(0);
    expect((await api.get(`/search?q=${encodeURIComponent('docker or reviewer')}`)).body.total).toBe(2);
  });

  it('ranks title matches above body matches', async () => {
    await api.post('/resources', { type: 'NOTE', title: 'Something else', content: 'mentions a reviewer once' });
    expect(titles((await api.get('/search?q=reviewer')).body)[0]).toBe('Code reviewer');
  });

  it('returns highlights with safe markers, never HTML', async () => {
    await api.post('/resources', { type: 'NOTE', title: 'XSS', content: '<img src=x onerror=alert(1)> payload keyword' });
    const hit = (await api.get('/search?q=keyword')).body.items[0];
    expect(hit.highlight).toContain('⟦keyword⟧');
    expect(hit.highlight).not.toContain('<img'); // Postgres strips tags; the client renders text anyway
  });

  it('handles junk input safely', async () => {
    for (const q of ["'); DROP TABLE \"Resource\"; --", '!!! ::: &&& |||', ':*', 'a'.repeat(200)]) {
      expect((await api.get(`/search?q=${encodeURIComponent(q)}`)).status).toBe(200);
    }
    expect((await api.get('/search?q=')).status).toBe(400);
    expect((await api.get(`/search?q=${'a'.repeat(201)}`)).status).toBe(400);
  });
});
