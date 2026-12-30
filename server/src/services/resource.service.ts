import { Prisma, type ResourceType } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type {
  CreateResourceInput,
  ListResourcesQuery,
  UpdateResourceInput,
} from '../schemas/resource.schema.js';
import { HttpError } from '../utils/http-error.js';
import { detectSource, hashUrl, titleFromUrl } from '../utils/url.js';

type Tx = Prisma.TransactionClient;

// Every query below is scoped by userId. Another user's resource is a 404, never a 403,
// so ids can't be probed.

export const resourceSelect = {
  id: true,
  type: true,
  title: true,
  url: true,
  description: true,
  content: true,
  language: true,
  thumbnailUrl: true,
  source: true,
  status: true,
  rating: true,
  isFavorite: true,
  isPinned: true,
  isArchived: true,
  isTrashed: true,
  trashedAt: true,
  lastOpenedAt: true,
  collectionId: true,
  createdAt: true,
  updatedAt: true,
  tags: { select: { tag: { select: { id: true, name: true, color: true } } }, orderBy: { tag: { name: 'asc' } } },
} satisfies Prisma.ResourceSelect;

type ResourceRow = Prisma.ResourceGetPayload<{ select: typeof resourceSelect }>;

export function toDto({ tags, ...rest }: ResourceRow) {
  return { ...rest, tags: tags.map((t) => t.tag) };
}
export type ResourceDto = ReturnType<typeof toDto>;

// ---------- helpers ----------

function assertTypeRules(type: ResourceType, v: { url?: string | null; content?: string | null; title?: string | null }) {
  if (type === 'LINK' && !v.url) throw new HttpError(400, 'A link needs a URL', 'URL_REQUIRED');
  if ((type === 'PROMPT' || type === 'SNIPPET') && !v.content) {
    throw new HttpError(400, `A ${type.toLowerCase()} needs content`, 'CONTENT_REQUIRED');
  }
  if (type === 'NOTE' && !v.content && !v.title) throw new HttpError(400, 'A note needs a title or content', 'CONTENT_REQUIRED');
}

function deriveTitle(type: ResourceType, url?: string | null, content?: string | null): string {
  if (url) return titleFromUrl(url);
  const firstLine = content?.trim().split('\n')[0]?.trim();
  if (firstLine) return firstLine.length > 80 ? `${firstLine.slice(0, 77)}…` : firstLine;
  return `Untitled ${type.toLowerCase()}`;
}

function urlFields(url: string | null | undefined) {
  if (url === undefined) return {};
  if (url === null) return { url: null, urlHash: null, source: null };
  return { url, urlHash: hashUrl(url), source: detectSource(url) };
}

async function assertCollectionOwned(tx: Tx, userId: string, collectionId: string | null | undefined) {
  if (!collectionId) return;
  const found = await tx.collection.findFirst({ where: { id: collectionId, userId }, select: { id: true } });
  if (!found) throw new HttpError(404, 'Collection not found', 'COLLECTION_NOT_FOUND');
}

/** Replaces a resource's tags; creates missing tags (names are already normalized by zod). */
async function setTags(tx: Tx, userId: string, resourceId: string, names: string[]) {
  const unique = [...new Set(names)];
  await tx.resourceTag.deleteMany({ where: { resourceId } });
  if (unique.length === 0) return;

  await tx.tag.createMany({ data: unique.map((name) => ({ userId, name })), skipDuplicates: true });
  const tags = await tx.tag.findMany({ where: { userId, name: { in: unique } }, select: { id: true } });
  await tx.resourceTag.createMany({ data: tags.map((t) => ({ resourceId, tagId: t.id })) });
}

async function findOwned(userId: string, id: string) {
  const resource = await prisma.resource.findFirst({ where: { id, userId }, select: resourceSelect });
  if (!resource) throw new HttpError(404, 'Resource not found', 'RESOURCE_NOT_FOUND');
  return resource;
}

// ---------- queries ----------

export async function listResources(userId: string, q: ListResourcesQuery) {
  const where: Prisma.ResourceWhereInput = {
    userId,
    type: q.type,
    status: q.status,
    collectionId: q.collectionId,
    ...(q.tag ? { tags: { some: { tag: { name: q.tag } } } } : {}),
    ...{
      all: { isTrashed: false, isArchived: false },
      favorites: { isTrashed: false, isFavorite: true },
      archived: { isTrashed: false, isArchived: true },
      trash: { isTrashed: true },
    }[q.view],
  };

  const sortBy: Record<ListResourcesQuery['sort'], Prisma.ResourceOrderByWithRelationInput> = {
    newest: { createdAt: 'desc' },
    oldest: { createdAt: 'asc' },
    updated: { updatedAt: 'desc' },
    title: { title: 'asc' },
  };
  const orderBy: Prisma.ResourceOrderByWithRelationInput[] =
    q.view === 'trash'
      ? [{ trashedAt: 'desc' }, { id: 'desc' }]
      : [{ isPinned: 'desc' }, sortBy[q.sort], { id: 'desc' }]; // id = stable tiebreaker for paging

  const [items, total] = await prisma.$transaction([
    prisma.resource.findMany({
      where,
      orderBy,
      select: resourceSelect,
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
    prisma.resource.count({ where }),
  ]);

  return { items: items.map(toDto), page: q.page, pageSize: q.pageSize, total };
}

export async function getResource(userId: string, id: string) {
  return toDto(await findOwned(userId, id));
}

/** Same URL already saved? Warn, don't block. */
export async function findDuplicates(userId: string, url: string, excludeId?: string) {
  return prisma.resource.findMany({
    where: { userId, urlHash: hashUrl(url), ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { id: true, title: true, createdAt: true, isTrashed: true, isArchived: true },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
}

// ---------- mutations ----------

export async function createResource(userId: string, input: CreateResourceInput) {
  const { tags, type, ...data } = input;
  assertTypeRules(type, data);

  const resource = await prisma.$transaction(async (tx) => {
    await assertCollectionOwned(tx, userId, data.collectionId);
    const created = await tx.resource.create({
      data: {
        ...data,
        ...urlFields(data.url),
        type,
        userId,
        title: data.title ?? deriveTitle(type, data.url, data.content),
      },
      select: { id: true },
    });
    if (tags?.length) await setTags(tx, userId, created.id, tags);
    return tx.resource.findUniqueOrThrow({ where: { id: created.id }, select: resourceSelect });
  });

  const duplicates = resource.url ? await findDuplicates(userId, resource.url, resource.id) : [];
  return { resource: toDto(resource), duplicates };
}

export async function updateResource(userId: string, id: string, input: UpdateResourceInput) {
  const current = await findOwned(userId, id);
  const { tags, ...data } = input;

  // Validate the resource as it will be after the update.
  const nextType = data.type ?? current.type;
  assertTypeRules(nextType, {
    url: data.url !== undefined ? data.url : current.url,
    content: data.content !== undefined ? data.content : current.content,
    title: data.title ?? current.title,
  });

  const updated = await prisma.$transaction(async (tx) => {
    await assertCollectionOwned(tx, userId, data.collectionId);
    await tx.resource.update({ where: { id }, data: { ...data, ...urlFields(data.url) } });
    if (tags) await setTags(tx, userId, id, tags);
    return tx.resource.findUniqueOrThrow({ where: { id }, select: resourceSelect });
  });
  return toDto(updated);
}

export async function trashResource(userId: string, id: string) {
  await findOwned(userId, id);
  return toDto(
    await prisma.resource.update({
      where: { id },
      data: { isTrashed: true, trashedAt: new Date() },
      select: resourceSelect,
    }),
  );
}

export async function restoreResource(userId: string, id: string) {
  await findOwned(userId, id);
  return toDto(
    await prisma.resource.update({ where: { id }, data: { isTrashed: false, trashedAt: null }, select: resourceSelect }),
  );
}

/** Hard delete, only from the trash (two-step delete protects against accidents). */
export async function deleteResourcePermanently(userId: string, id: string) {
  const resource = await findOwned(userId, id);
  if (!resource.isTrashed) throw new HttpError(409, 'Move the item to the trash first', 'NOT_IN_TRASH');
  // TODO(storage): delete attachment files from Cloudinary/Supabase Storage here.
  await prisma.resource.delete({ where: { id } });
}

export async function emptyTrash(userId: string) {
  const { count } = await prisma.resource.deleteMany({ where: { userId, isTrashed: true } });
  return { deleted: count };
}

/** Records a visit without bumping updatedAt (raw SQL skips Prisma's @updatedAt). */
export async function markOpened(userId: string, id: string) {
  const rows = await prisma.$executeRaw`
    UPDATE "Resource" SET "lastOpenedAt" = now() WHERE "id" = ${id}::uuid AND "userId" = ${userId}::uuid`;
  if (rows === 0) throw new HttpError(404, 'Resource not found', 'RESOURCE_NOT_FOUND');
}

export async function countResources(userId: string) {
  // Trashed items count toward the limit; otherwise trash -> save -> restore bypasses it.
  return prisma.resource.count({ where: { userId } });
}

/** Loads resources by id (scoped to the user), preserving the given order. */
export async function getResourcesByIds(userId: string, ids: string[]) {
  if (ids.length === 0) return [];
  const rows = await prisma.resource.findMany({ where: { userId, id: { in: ids } }, select: resourceSelect });
  const byId = new Map(rows.map((r) => [r.id, toDto(r)]));
  return ids.map((id) => byId.get(id)).filter((r): r is ResourceDto => r !== undefined);
}
