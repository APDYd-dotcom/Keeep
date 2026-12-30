import { LearningStatus, ResourceType } from '../generated/prisma/client.js';
import { z } from 'zod';

/** Optional text: trimmed, "" becomes null. */
const optText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === '' ? null : v)).nullish();

// http(s) only: a stored "javascript:" URL would become XSS when rendered as a link.
const httpUrl = z.url({ protocol: /^https?$/, message: 'Enter a valid http(s) URL' }).max(2048);

const tagName = z.string().trim().toLowerCase().min(1).max(32);

const fields = {
  title: z.string().trim().min(1).max(300),
  url: httpUrl.nullish(),
  description: optText(2000),
  content: z.string().max(100_000).transform((v) => (v.trim() === '' ? null : v)).nullish(),
  language: optText(32),
  thumbnailUrl: httpUrl.nullish(),
  status: z.enum(LearningStatus).optional(),
  rating: z.number().int().min(1).max(5).nullish(),
  isFavorite: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  collectionId: z.uuid().nullish(),
  tags: z.array(tagName).max(20).optional(),
};

export const createResourceSchema = z.object({
  ...fields,
  type: z.enum(ResourceType).default('LINK'),
  title: fields.title.optional(), // derived from URL / content when missing
});
export type CreateResourceInput = z.infer<typeof createResourceSchema>;

export const updateResourceSchema = z
  .object({ ...fields, type: z.enum(ResourceType).optional() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;

export const listResourcesSchema = z.object({
  view: z.enum(['all', 'favorites', 'archived', 'trash']).default('all'),
  type: z.enum(ResourceType).optional(),
  status: z.enum(LearningStatus).optional(),
  collectionId: z.uuid().optional(),
  tag: tagName.optional(),
  sort: z.enum(['newest', 'oldest', 'updated', 'title']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
});
export type ListResourcesQuery = z.infer<typeof listResourcesSchema>;

export const idParamSchema = z.object({ id: z.uuid() });

export const checkDuplicateSchema = z.object({ url: httpUrl });
