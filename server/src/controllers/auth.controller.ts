import type { Request, Response } from 'express';
import { getMe, syncUser } from '../services/auth.service.js';
import { getAuth } from '../utils/auth.js';

export async function sync(req: Request, res: Response) {
  res.json({ user: await syncUser(getAuth(req).claims) });
}

export async function me(req: Request, res: Response) {
  res.json({ user: await getMe(getAuth(req).userId) });
}
