import type { Request, Response } from 'express';
import {
  checkDuplicateSchema,
  createResourceSchema,
  idParamSchema,
  listResourcesSchema,
  updateResourceSchema,
} from '../schemas/resource.schema.js';
import * as resources from '../services/resource.service.js';
import { getAuth } from '../utils/auth.js';

const id = (req: Request) => idParamSchema.parse(req.params).id;

export async function list(req: Request, res: Response) {
  res.json(await resources.listResources(getAuth(req).userId, listResourcesSchema.parse(req.query)));
}

export async function get(req: Request, res: Response) {
  res.json({ resource: await resources.getResource(getAuth(req).userId, id(req)) });
}

export async function create(req: Request, res: Response) {
  const result = await resources.createResource(getAuth(req).userId, createResourceSchema.parse(req.body));
  res.status(201).json(result);
}

export async function update(req: Request, res: Response) {
  const resource = await resources.updateResource(getAuth(req).userId, id(req), updateResourceSchema.parse(req.body));
  res.json({ resource });
}

export async function trash(req: Request, res: Response) {
  res.json({ resource: await resources.trashResource(getAuth(req).userId, id(req)) });
}

export async function restore(req: Request, res: Response) {
  res.json({ resource: await resources.restoreResource(getAuth(req).userId, id(req)) });
}

export async function destroy(req: Request, res: Response) {
  await resources.deleteResourcePermanently(getAuth(req).userId, id(req));
  res.status(204).end();
}

export async function emptyTrash(req: Request, res: Response) {
  res.json(await resources.emptyTrash(getAuth(req).userId));
}

export async function open(req: Request, res: Response) {
  await resources.markOpened(getAuth(req).userId, id(req));
  res.status(204).end();
}

export async function checkDuplicate(req: Request, res: Response) {
  const { url } = checkDuplicateSchema.parse(req.body);
  res.json({ duplicates: await resources.findDuplicates(getAuth(req).userId, url) });
}
