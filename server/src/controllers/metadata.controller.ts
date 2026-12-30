import type { Request, Response } from 'express';
import { metadataRequestSchema } from '../schemas/metadata.schema.js';
import { getLinkMetadata } from '../services/metadata.service.js';

export async function fetchMetadata(req: Request, res: Response) {
  const { url } = metadataRequestSchema.parse(req.body);
  res.json({ metadata: await getLinkMetadata(url) });
}
