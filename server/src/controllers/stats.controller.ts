import type { Request, Response } from 'express';
import { statsSchema } from '../schemas/stats.schema.js';
import { getStats } from '../services/stats.service.js';
import { getAuth } from '../utils/auth.js';

export async function stats(req: Request, res: Response) {
  const { tz } = statsSchema.parse(req.query);
  res.json(await getStats(getAuth(req).userId, tz));
}
