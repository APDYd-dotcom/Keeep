import { api } from '@/lib/api';
import type { ResourceType, SearchResponse } from '@/types/api';

export const searchApi = {
  search: (params: { q: string; type?: ResourceType; page?: number }) => {
    const query = new URLSearchParams({ q: params.q });
    if (params.type) query.set('type', params.type);
    if (params.page) query.set('page', String(params.page));
    return api<SearchResponse>(`/search?${query}`);
  },
};
