import type { RequestHandler } from 'express';
import { verifyAccessToken } from '../lib/supabase-jwt.js';
import { HttpError } from '../utils/http-error.js';

/** Requires a valid Supabase access token: `Authorization: Bearer <jwt>`. Sets req.auth. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  if (!token) throw new HttpError(401, 'Missing bearer token', 'UNAUTHENTICATED');

  const claims = await verifyAccessToken(token);
  req.auth = { userId: claims.sub, email: claims.email, claims };
  next();
};
