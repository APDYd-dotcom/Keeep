import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a hex color like #4f46e5');
const optText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === '' ? null : v)).nullish();

export const createCollectionSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  description: optText(500),
  color: color.nullish(),
  icon: z.string().trim().max(8).nullish(), // an emoji
});

export const updateCollectionSchema = createCollectionSchema
  .extend({ position: z.number().int().min(0).max(10_000) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const updateTagSchema = z
  .object({
    name: z.string().trim().toLowerCase().min(1).max(32),
    color: color.nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
