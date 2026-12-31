import { describe, expect, it } from 'vitest';
import { suggestTags } from '../src/utils/tag-suggestions.js';
import { useTestApp } from './helpers';

const app = useTestApp();

describe('POST /metadata', () => {
  it('returns the same fallback shape for blocked and unreachable URLs (no network oracle)', async () => {
    const { api } = await app.user();
    const blocked = await api.post('/metadata', { url: 'http://127.0.0.1:4000/api/health' });
    const privateDns = await api.post('/metadata', { url: 'http://db/' });
    expect(blocked.status).toBe(200);
    expect(blocked.body.metadata).toMatchObject({ fetched: false, title: '127.0.0.1/api/health', thumbnailUrl: null });
    expect(privateDns.body.metadata.fetched).toBe(false);
    expect(Object.keys(blocked.body.metadata)).toEqual(Object.keys(privateDns.body.metadata));
    expect(JSON.stringify(blocked.body)).not.toMatch(/blocked|refused|not allowed/i);
  });

  it('rejects non-http URLs', async () => {
    const { api } = await app.user();
    expect((await api.post('/metadata', { url: 'javascript:alert(1)' })).status).toBe(400);
  });

  it('rate limits per user', async () => {
    const { api } = await app.user();
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) statuses.push((await api.post('/metadata', { url: 'http://127.0.0.1/' })).status);
    expect(statuses.at(-1)).toBe(429);
    const other = await app.user();
    expect((await other.api.post('/metadata', { url: 'http://127.0.0.1/' })).status).toBe(200);
  });

  it.runIf(process.env.RUN_NETWORK_TESTS === '1')('parses real pages', async () => {
    const { api } = await app.user();
    const gh = (await api.post('/metadata', { url: 'https://github.com/vuejs/core' })).body.metadata;
    expect(gh.title).toMatch(/vue/i);
    expect(gh.suggestedTags).toEqual(expect.arrayContaining(['github', 'vue']));
    const yt = (await api.post('/metadata', { url: 'https://youtu.be/jNQXAC9IVRw' })).body.metadata;
    expect(yt.title).toBe('Me at the zoo');
  });
});

describe('suggestTags', () => {
  it('combines source tags and keywords', () => {
    expect(suggestTags('youtube', 'Learn TypeScript and Vue.js in 1 hour')).toEqual(['video', 'typescript', 'vue']);
    expect(suggestTags('example.com', 'Nothing relevant here')).toEqual([]);
  });
});
