import type { Request } from 'express';
import { HttpError } from './http-error.js';

/** Narrows req.auth inside protected controllers. */
export function getAuth(req: Request) {
  if (!req.auth) throw new HttpError(401, 'Unauthenticated', 'UNAUTHENTICATED');
  return req.auth;
}
