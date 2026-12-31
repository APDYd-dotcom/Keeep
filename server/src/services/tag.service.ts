import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/http-error.js';

const select = {
  id: true,
  name: true,
  color: true,
  _count: { select: { resources: { where: { resource: { isTrashed: false } } } } },
} as const;

const toDto = ({ _count, ...t }: { id: string; name: string; color: string | null; _count: { resources: number } }) => ({
  ...t,
  resourceCount: _count.resources,
});

async function findOwned(userId: string, id: string) {
  const tag = await prisma.tag.findFirst({ where: { id, userId } });
  if (!tag) throw new HttpError(404, 'Tag not found', 'TAG_NOT_FOUND');
  return tag;
}

/** Tags with usage counts, most used first. Unused tags are included (count 0). */
export async function listTags(userId: string) {
  const rows = await prisma.tag.findMany({ where: { userId }, select });
  return rows.map(toDto).sort((a, b) => b.resourceCount - a.resourceCount || a.name.localeCompare(b.name));
}

/**
 * Rename and/or recolor. Renaming onto an existing tag MERGES them: resources move
 * to the existing tag and this one is deleted. (Search vectors update via triggers.)
 */
export async function updateTag(userId: string, id: string, data: { name?: string; color?: string | null }) {
  const tag = await findOwned(userId, id);

  if (data.name && data.name !== tag.name) {
    const target = await prisma.tag.findUnique({ where: { userId_name: { userId, name: data.name } } });
    if (target) {
      await prisma.$transaction(async (tx) => {
        const links = await tx.resourceTag.findMany({ where: { tagId: tag.id }, select: { resourceId: true } });
        await tx.resourceTag.createMany({
          data: links.map((l) => ({ resourceId: l.resourceId, tagId: target.id })),
          skipDuplicates: true,
        });
        await tx.tag.delete({ where: { id: tag.id } });
        if (data.color !== undefined) await tx.tag.update({ where: { id: target.id }, data: { color: data.color } });
      });
      const merged = await prisma.tag.findUniqueOrThrow({ where: { id: target.id }, select });
      return { tag: toDto(merged), mergedInto: target.id };
    }
  }

  const updated = await prisma.tag.update({ where: { id }, data, select });
  return { tag: toDto(updated), mergedInto: null };
}

export async function deleteTag(userId: string, id: string) {
  await findOwned(userId, id);
  await prisma.tag.delete({ where: { id } });
}
