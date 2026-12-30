import { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../utils/http-error.js';

const MAX_COLLECTIONS = 200;

const select = {
  id: true,
  name: true,
  description: true,
  color: true,
  icon: true,
  position: true,
  createdAt: true,
  _count: { select: { resources: { where: { isTrashed: false } } } },
} satisfies Prisma.CollectionSelect;

type Row = Prisma.CollectionGetPayload<{ select: typeof select }>;
const toDto = ({ _count, ...c }: Row) => ({ ...c, resourceCount: _count.resources });

function rethrowDuplicate(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    throw new HttpError(409, 'You already have a collection with this name', 'COLLECTION_EXISTS');
  }
  throw err;
}

async function assertOwned(userId: string, id: string) {
  const found = await prisma.collection.findFirst({ where: { id, userId }, select: { id: true } });
  if (!found) throw new HttpError(404, 'Collection not found', 'COLLECTION_NOT_FOUND');
}

export async function listCollections(userId: string) {
  const rows = await prisma.collection.findMany({
    where: { userId },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select,
  });
  return rows.map(toDto);
}

export async function createCollection(
  userId: string,
  data: { name: string; description?: string | null; color?: string | null; icon?: string | null },
) {
  const count = await prisma.collection.count({ where: { userId } });
  if (count >= MAX_COLLECTIONS) throw new HttpError(403, `Up to ${MAX_COLLECTIONS} collections`, 'COLLECTION_LIMIT');
  try {
    return toDto(await prisma.collection.create({ data: { ...data, userId, position: count }, select }));
  } catch (err) {
    rethrowDuplicate(err);
  }
}

export async function updateCollection(userId: string, id: string, data: Prisma.CollectionUpdateInput) {
  await assertOwned(userId, id);
  try {
    return toDto(await prisma.collection.update({ where: { id }, data, select }));
  } catch (err) {
    rethrowDuplicate(err);
  }
}

/** Deletes the collection only; its resources stay (collectionId -> null). */
export async function deleteCollection(userId: string, id: string) {
  await assertOwned(userId, id);
  await prisma.collection.delete({ where: { id } });
}
