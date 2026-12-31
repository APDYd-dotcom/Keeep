import type { Request, Response } from 'express';
import { createCollectionSchema, updateCollectionSchema } from '../schemas/collection.schema.js';
import { idParamSchema } from '../schemas/resource.schema.js';
import * as collections from '../services/collection.service.js';
import { getAuth } from '../utils/auth.js';

const id = (req: Request) => idParamSchema.parse(req.params).id;

export async function list(req: Request, res: Response) {
  res.json({ collections: await collections.listCollections(getAuth(req).userId) });
}

export async function create(req: Request, res: Response) {
  const collection = await collections.createCollection(getAuth(req).userId, createCollectionSchema.parse(req.body));
  res.status(201).json({ collection });
}

export async function update(req: Request, res: Response) {
  const collection = await collections.updateCollection(getAuth(req).userId, id(req), updateCollectionSchema.parse(req.body));
  res.json({ collection });
}

export async function destroy(req: Request, res: Response) {
  await collections.deleteCollection(getAuth(req).userId, id(req));
  res.status(204).end();
}
