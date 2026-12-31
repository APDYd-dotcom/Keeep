import { generateKeyPair } from 'jose';
import { describe, expect, it } from 'vitest';
import { signToken, useTestApp } from './helpers';

const app = useTestApp();
const SUB = '11111111-2222-4333-8444-555555555555';
const base = { sub: SUB, email: 'dev@example.test', user_metadata: { full_name: 'Test Dev', avatar_url: 'https://x.test/a.png' } };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('auth middleware', () => {
  it('rejects missing, malformed and unsigned tokens', async () => {
    expect((await app.anon().get('/auth/me')).status).toBe(401);
    expect((await app.as('abc.def').get('/auth/me')).body.error.code).toBe('INVALID_TOKEN');
    const none = `${b64({ alg: 'none' })}.${b64({ ...base, iss: 'x', aud: 'authenticated', exp: 9e9 })}.`;
    expect((await app.as(none).get('/auth/me')).status).toBe(401);
  });

  it.each([
    ['expired', { expiresIn: '-10s' }, 'TOKEN_EXPIRED'],
    ['wrong audience', { audience: 'anon' }, 'INVALID_TOKEN'],
    ['wrong issuer', { issuer: 'https://evil.test/auth/v1' }, 'INVALID_TOKEN'],
  ] as const)('rejects %s tokens', async (_name, opts, code) => {
    const res = await app.as(await signToken(base, opts)).get('/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe(code);
  });

  it('rejects tokens signed by another key', async () => {
    const { privateKey } = await generateKeyPair('ES256');
    expect((await app.as(await signToken(base, { key: privateKey })).get('/auth/me')).status).toBe(401);
  });

  it('rejects service_role tokens', async () => {
    expect((await app.as(await signToken({ ...base, role: 'service_role' })).get('/auth/me')).status).toBe(401);
  });

  it('rejects HS256 tokens when no legacy secret is configured', async () => {
    const token = await signToken(base, { alg: 'HS256', key: new TextEncoder().encode('x'.repeat(40)) });
    expect((await app.as(token).get('/auth/me')).status).toBe(401);
  });

  it('keeps /health public', async () => {
    expect((await app.anon().get('/health')).status).toBe(200);
  });
});

describe('POST /auth/sync and GET /auth/me', () => {
  it('provisions the user idempotently from token claims', async () => {
    const api = app.as(await signToken(base));
    expect((await api.get('/auth/me')).body.error.code).toBe('USER_NOT_SYNCED');

    const first = await api.post('/auth/sync');
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({ id: SUB, email: 'dev@example.test', name: 'Test Dev', plan: 'FREE' });
    expect(first.body.user).not.toHaveProperty('stripeCustomerId');

    expect((await api.post('/auth/sync')).status).toBe(200);
    expect((await api.get('/auth/me')).body.user.id).toBe(SUB);
  });
});
