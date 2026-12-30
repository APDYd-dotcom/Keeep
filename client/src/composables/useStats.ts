import { useQuery } from '@tanstack/vue-query';
import type { MaybeRefOrGetter } from 'vue';
import { toValue } from 'vue';
import { api } from '@/lib/api';
import type { Stats } from '@/types/api';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function useStats(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['stats', tz],
    queryFn: () => api<Stats>(`/stats?tz=${encodeURIComponent(tz)}`),
    enabled: () => toValue(enabled),
    staleTime: 60_000,
  });
}
