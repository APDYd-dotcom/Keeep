import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { importJWK, SignJWT } from 'jose';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { testPrivateJwk } from './keys';
import { TEST_SUPABASE_URL } from './test-env';

export { prisma };

const ISSUER = `${TEST_SUPABASE_URL}/auth/v1`;
const keyPromise = importJWK(testPrivateJwk, 'ES256');

export async function signToken(
  claims: Record<string, unknown>,
  opts: { issuer?: string; audience?: string; expiresIn?: string; key?: CryptoKey | Uint8Array; alg?: string } = {},
) {
  return new SignJWT({ role: 'authenticated', ...claims })
    .setProtectedHeader({ alg: opts.alg ?? 'ES256', kid: 'test-key' })
    .setIssuer(opts.issuer ?? ISSUER)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h')
    .sign(opts.key ?? (await keyPromise));
}

export interface ApiResult<T = any> {
  status: number;
  body: T;
}

export function apiClient(base: string, token?: string) {
  const call = async (method: string, path: string, body?: unknown): Promise<ApiResult> => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  return {
    get: (path: string) => call('GET', path),
    post: (path: string, body?: unknown) => call('POST', path, body ?? {}),
    patch: (path: string, body: unknown) => call('PATCH', path, body),
    delete: (path: string) => call('DELETE', path),
  };
}
export type ApiClient = ReturnType<typeof apiClient>;

/**
 * Per-file setup: starts the app on a random port, wipes the DB before each test.
 * Returns a getter for the base URL and a helper to create signed-in users.
 */
export function useTestApp() {
  let server: ReturnType<ReturnType<typeof createApp>['listen']>;
  let base = '';

  beforeAll(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  });
  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE "User" CASCADE');
  });
  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  return {
    base: () => base,
    anon: () => apiClient(base),
    as: (token: string) => apiClient(base, token),
    /** Creates a synced user and returns its id, token and API client. */
    async user(claims: Record<string, unknown> = {}) {
      const id = randomUUID();
      const token = await signToken({ sub: id, email: `${id.slice(0, 8)}@example.test`, ...claims });
      const api = apiClient(base, token);
      const sync = await api.post('/auth/sync');
      if (sync.status !== 200) throw new Error(`sync failed: ${JSON.stringify(sync.body)}`);
      return { id, token, api };
    },
  };
}
