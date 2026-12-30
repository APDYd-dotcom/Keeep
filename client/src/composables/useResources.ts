import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { type MaybeRefOrGetter, computed, toValue } from 'vue';
import { resourcesApi } from '@/features/resources/api';
import type { Paginated, Resource, ResourceFilters, ResourceInput } from '@/types/api';

export const resourceKeys = {
  all: ['resources'] as const,
  lists: () => [...resourceKeys.all, 'list'] as const,
  list: (filters: ResourceFilters) => [...resourceKeys.lists(), filters] as const,
};

export function useResourceList(filters: MaybeRefOrGetter<ResourceFilters>) {
  return useQuery({
    queryKey: computed(() => resourceKeys.list(toValue(filters))),
    queryFn: () => resourcesApi.list(toValue(filters)),
    placeholderData: keepPreviousData, // no flash when switching tabs/pages
  });
}

/** Invalidate resource lists, search results, and collection/tag counts. */
function useInvalidateLists() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: resourceKeys.all }),
      qc.invalidateQueries({ queryKey: ['collections'] }),
      qc.invalidateQueries({ queryKey: ['tags'] }),
      qc.invalidateQueries({ queryKey: ['stats'] }),
    ]);
}

export function useCreateResource() {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: resourcesApi.create, onSuccess: invalidate });
}

/**
 * PATCH with optimistic update in every cached list, so toggling
 * favorite/pin/status feels instant. Rolls back on error.
 */
export function useUpdateResource() {
  const qc = useQueryClient();
  const invalidate = useInvalidateLists();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ResourceInput }) => resourcesApi.update(id, input),
    onMutate: async ({ id, input }) => {
      await qc.cancelQueries({ queryKey: resourceKeys.lists() });
      const snapshot = qc.getQueriesData<Paginated<Resource>>({ queryKey: resourceKeys.lists() });
      const { tags: _tags, ...scalar } = input; // tags need server ids; let the refetch fill them
      qc.setQueriesData<Paginated<Resource>>({ queryKey: resourceKeys.lists() }, (old) =>
        old && { ...old, items: old.items.map((r) => (r.id === id ? { ...r, ...scalar } as Resource : r)) },
      );
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => ctx?.snapshot.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: invalidate,
  });
}

export function useTrashResource() {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: resourcesApi.trash, onSuccess: invalidate });
}

export function useRestoreResource() {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: resourcesApi.restore, onSuccess: invalidate });
}

export function useDeleteResource() {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: resourcesApi.destroy, onSuccess: invalidate });
}

export function useEmptyTrash() {
  const invalidate = useInvalidateLists();
  return useMutation({ mutationFn: resourcesApi.emptyTrash, onSuccess: invalidate });
}
