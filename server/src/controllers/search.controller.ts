import type { Request, Response } from 'express';
import { searchSchema } from '../schemas/search.schema.js';
import { search } from '../services/search.service.js';
import { getAuth } from '../utils/auth.js';

export async function searchResources(req: Request, res: Response) {
  res.json(await search(getAuth(req).userId, searchSchema.parse(req.query)));
}
