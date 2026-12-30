import { useQuery } from '@tanstack/vue-query';
import { api } from '@/lib/api';
import type { HealthResponse } from '@/types/api';

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: () => api<HealthResponse>('/health'),
    retry: false,
  });
}
