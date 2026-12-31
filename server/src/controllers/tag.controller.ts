import type { Request, Response } from 'express';
import { updateTagSchema } from '../schemas/collection.schema.js';
import { idParamSchema } from '../schemas/resource.schema.js';
import * as tags from '../services/tag.service.js';
import { getAuth } from '../utils/auth.js';

const id = (req: Request) => idParamSchema.parse(req.params).id;

export async function list(req: Request, res: Response) {
  res.json({ tags: await tags.listTags(getAuth(req).userId) });
}

export async function update(req: Request, res: Response) {
  res.json(await tags.updateTag(getAuth(req).userId, id(req), updateTagSchema.parse(req.body)));
}

export async function destroy(req: Request, res: Response) {
  await tags.deleteTag(getAuth(req).userId, id(req));
  res.status(204).end();
}
