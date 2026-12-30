import { ResourceType } from '../generated/prisma/client.js';
import { z } from 'zod';

export const searchSchema = z.object({
  q: z.string().trim().min(1, 'Type something to search').max(200),
  type: z.enum(ResourceType).optional(),
  includeArchived: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).max(50).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type SearchQuery = z.infer<typeof searchSchema>;
