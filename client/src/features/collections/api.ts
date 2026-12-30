import { api } from '@/lib/api';
import type { Collection, TagWithCount } from '@/types/api';

const json = (body: unknown) => ({ body: JSON.stringify(body) });

type CollectionInput = Partial<Pick<Collection, 'name' | 'description' | 'color' | 'icon' | 'position'>>;

export const collectionsApi = {
  list: () => api<{ collections: Collection[] }>('/collections').then((r) => r.collections),
  create: (input: CollectionInput & { name: string }) =>
    api<{ collection: Collection }>('/collections', { method: 'POST', ...json(input) }).then((r) => r.collection),
  update: (id: string, input: CollectionInput) =>
    api<{ collection: Collection }>(`/collections/${id}`, { method: 'PATCH', ...json(input) }).then((r) => r.collection),
  remove: (id: string) => api<null>(`/collections/${id}`, { method: 'DELETE' }),
};

export const tagsApi = {
  list: () => api<{ tags: TagWithCount[] }>('/tags').then((r) => r.tags),
  update: (id: string, input: { name?: string; color?: string | null }) =>
    api<{ tag: TagWithCount; mergedInto: string | null }>(`/tags/${id}`, { method: 'PATCH', ...json(input) }),
  remove: (id: string) => api<null>(`/tags/${id}`, { method: 'DELETE' }),
};
