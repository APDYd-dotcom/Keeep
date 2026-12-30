import { api } from '@/lib/api';
import type { DuplicateRef, LinkMetadata, Paginated, Resource, ResourceFilters, ResourceInput } from '@/types/api';

function toQuery(filters: ResourceFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  return params.toString();
}

const json = (body: unknown) => ({ body: JSON.stringify(body) });

export const resourcesApi = {
  list: (filters: ResourceFilters) => api<Paginated<Resource>>(`/resources?${toQuery(filters)}`),
  get: (id: string) => api<{ resource: Resource }>(`/resources/${id}`).then((r) => r.resource),
  create: (input: ResourceInput) =>
    api<{ resource: Resource; duplicates: DuplicateRef[] }>('/resources', { method: 'POST', ...json(input) }),
  update: (id: string, input: ResourceInput) =>
    api<{ resource: Resource }>(`/resources/${id}`, { method: 'PATCH', ...json(input) }).then((r) => r.resource),
  trash: (id: string) => api<{ resource: Resource }>(`/resources/${id}`, { method: 'DELETE' }).then((r) => r.resource),
  restore: (id: string) =>
    api<{ resource: Resource }>(`/resources/${id}/restore`, { method: 'POST' }).then((r) => r.resource),
  destroy: (id: string) => api<null>(`/resources/${id}/permanent`, { method: 'DELETE' }),
  emptyTrash: () => api<{ deleted: number }>('/resources/trash', { method: 'DELETE' }),
  open: (id: string) => api<null>(`/resources/${id}/open`, { method: 'POST' }),
  checkDuplicate: (url: string) =>
    api<{ duplicates: DuplicateRef[] }>('/resources/check-duplicate', { method: 'POST', ...json({ url }) }).then(
      (r) => r.duplicates,
    ),
  metadata: (url: string) =>
    api<{ metadata: LinkMetadata }>('/metadata', { method: 'POST', ...json({ url }) }).then((r) => r.metadata),
};
