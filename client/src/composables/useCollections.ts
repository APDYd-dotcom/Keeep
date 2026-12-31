import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { collectionsApi, tagsApi } from '@/features/collections/api';

export const collectionKeys = { all: ['collections'] as const };
export const tagKeys = { all: ['tags'] as const };

export function useCollections() {
  return useQuery({ queryKey: collectionKeys.all, queryFn: collectionsApi.list, staleTime: 60_000 });
}

export function useTags() {
  return useQuery({ queryKey: tagKeys.all, queryFn: tagsApi.list, staleTime: 60_000 });
}

/** Collections/tags changes can affect resource lists and search (names, filters). */
function useInvalidateLibrary() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: collectionKeys.all }),
      qc.invalidateQueries({ queryKey: tagKeys.all }),
      qc.invalidateQueries({ queryKey: ['resources'] }),
    ]);
}

export function useCreateCollection() {
  const invalidate = useInvalidateLibrary();
  return useMutation({ mutationFn: collectionsApi.create, onSuccess: invalidate });
}

export function useUpdateCollection() {
  const invalidate = useInvalidateLibrary();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; name?: string; icon?: string | null }) => collectionsApi.update(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCollection() {
  const invalidate = useInvalidateLibrary();
  return useMutation({ mutationFn: collectionsApi.remove, onSuccess: invalidate });
}

export function useRenameTag() {
  const invalidate = useInvalidateLibrary();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => tagsApi.update(id, { name }),
    onSuccess: invalidate,
  });
}

export function useDeleteTag() {
  const invalidate = useInvalidateLibrary();
  return useMutation({ mutationFn: tagsApi.remove, onSuccess: invalidate });
}
