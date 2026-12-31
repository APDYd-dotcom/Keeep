import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { type MaybeRefOrGetter, computed, toValue } from 'vue';
import { searchApi } from '@/features/search/api';
import type { ResourceType } from '@/types/api';

export function useSearch(params: MaybeRefOrGetter<{ q: string; type?: ResourceType; page?: number }>) {
  return useQuery({
    // Under ['resources'] so any resource mutation also refreshes search results.
    queryKey: computed(() => ['resources', 'search', toValue(params)] as const),
    queryFn: () => searchApi.search(toValue(params)),
    enabled: computed(() => toValue(params).q.trim().length > 0),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });
}
