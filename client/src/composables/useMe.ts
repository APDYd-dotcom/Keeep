import { useQuery } from '@tanstack/vue-query';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import type { User } from '@/types/api';

/**
 * The app user (plan, profile). Uses POST /auth/sync, which is an idempotent
 * upsert, so the first request of each session also provisions the user.
 */
export function useMe() {
  const { authUser } = storeToRefs(useAuthStore());
  const userId = computed(() => authUser.value?.id);

  return useQuery({
    queryKey: computed(() => ['me', userId.value]),
    queryFn: () => api<{ user: User }>('/auth/sync', { method: 'POST' }).then((r) => r.user),
    enabled: computed(() => Boolean(userId.value)),
    staleTime: Infinity,
  });
}
