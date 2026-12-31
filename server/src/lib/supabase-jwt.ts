import { createRemoteJWKSet, decodeProtectedHeader, jwtVerify, type JWTPayload, errors as joseErrors } from 'jose';
import { env } from '../config/env.js';
import { HttpError } from '../utils/http-error.js';

/**
 * Verifies a Supabase access token locally (no network call per request).
 *
 * - Asymmetric keys (ES256/RS256, the default for new Supabase projects):
 *   verified against the project's JWKS, fetched once and cached by jose
 *   (key rotation is handled automatically).
 * - Legacy HS256 shared secret: verified with SUPABASE_JWT_SECRET, if set.
 */

export interface SupabaseClaims extends JWTPayload {
  sub: string;
  email?: string;
  role?: string;
  is_anonymous?: boolean;
  user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
}

const issuer = env.SUPABASE_URL ? `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1` : undefined;
const jwks = issuer ? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)) : undefined;
const hsSecret = env.SUPABASE_JWT_SECRET ? new TextEncoder().encode(env.SUPABASE_JWT_SECRET) : undefined;

export async function verifyAccessToken(token: string): Promise<SupabaseClaims> {
  if (!issuer || !jwks) {
    throw new HttpError(500, 'Auth is not configured (SUPABASE_URL missing)', 'AUTH_NOT_CONFIGURED');
  }

  let alg: string | undefined;
  try {
    alg = decodeProtectedHeader(token).alg;
  } catch {
    throw new HttpError(401, 'Malformed token', 'INVALID_TOKEN');
  }

  const options = { issuer, audience: 'authenticated' };

  try {
    const { payload } =
      alg === 'HS256'
        ? hsSecret
          ? await jwtVerify(token, hsSecret, { ...options, algorithms: ['HS256'] })
          : (() => {
              throw new HttpError(401, 'HS256 tokens are not accepted', 'INVALID_TOKEN');
            })()
        : await jwtVerify(token, jwks, { ...options, algorithms: ['ES256', 'RS256'] });

    if (!payload.sub || payload.role !== 'authenticated') {
      throw new HttpError(401, 'Invalid token subject', 'INVALID_TOKEN');
    }
    return payload as SupabaseClaims;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    // Couldn't fetch Supabase's public keys (DNS, offline, timeout): not the user's fault.
    // jose reports token problems as JOSEError; a network failure surfaces as a plain fetch error.
    if (err instanceof joseErrors.JWKSTimeout || !(err instanceof joseErrors.JOSEError)) {
      console.error('[auth] cannot reach Supabase JWKS:', (err as Error).message, (err as { cause?: Error }).cause?.message ?? '');
      throw new HttpError(503, 'Can’t reach the sign-in service right now. Please try again in a moment.', 'AUTH_UNAVAILABLE');
    }
    const expired = (err as { code?: string }).code === 'ERR_JWT_EXPIRED';
    throw new HttpError(401, expired ? 'Token expired' : 'Invalid token', expired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN');
  }
}
