<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import BaseButton from '@/components/ui/BaseButton.vue';
import { useCollections } from '@/composables/useCollections';
import { useMe } from '@/composables/useMe';
import { useEmptyTrash, useResourceList } from '@/composables/useResources';
import LibrarySidebar from '@/features/collections/components/LibrarySidebar.vue';
import ResourceCard from '@/features/resources/components/ResourceCard.vue';
import ResourceEmptyState from '@/features/resources/components/ResourceEmptyState.vue';
import { RESOURCE_TYPES } from '@/features/resources/constants';
import SearchResults from '@/features/search/components/SearchResults.vue';
import PlanUsage from '@/features/stats/components/PlanUsage.vue';
import StatsOverview from '@/features/stats/components/StatsOverview.vue';
import { useUiStore } from '@/stores/ui';
import type { ResourceFilters, ResourceType, ResourceView } from '@/types/api';

const PAGE_SIZE = 24;
const views: { value: ResourceView; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'favorites', label: 'Favorites' },
  { value: 'archived', label: 'Archived' },
  { value: 'trash', label: 'Trash' },
];

const { data: me } = useMe();
const route = useRoute();
const searchQuery = computed(() => (typeof route.query.q === 'string' ? route.query.q.trim() : ''));
const view = ref<ResourceView>('all');
const type = ref<ResourceType>();
const tag = ref<string>();
const collectionId = ref<string>();
const page = ref(1);

watch([view, type, tag, collectionId], () => (page.value = 1));

// New items are saved into the collection being viewed.
const ui = useUiStore();
watch(collectionId, (id) => (ui.activeCollectionId = id ?? null), { immediate: true });

const { data: collections } = useCollections();
const activeCollection = computed(() => collections.value?.find((c) => c.id === collectionId.value));
// Collection deleted (here or elsewhere): drop the filter.
watch(collections, (list) => {
  if (collectionId.value && list && !list.some((c) => c.id === collectionId.value)) collectionId.value = undefined;
});

const filters = computed<ResourceFilters>(() => ({
  view: view.value,
  type: type.value,
  tag: tag.value,
  collectionId: collectionId.value,
  page: page.value,
  pageSize: PAGE_SIZE,
}));
const { data, isPending, isError, error, isPlaceholderData } = useResourceList(filters);
const totalPages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / PAGE_SIZE)));
const isFiltered = computed(() => Boolean(type.value || tag.value || collectionId.value));

const emptyTrash = useEmptyTrash();
function onEmptyTrash() {
  if (confirm(`Delete all ${data.value?.total ?? ''} items in the trash forever? This can’t be undone.`)) {
    emptyTrash.mutate();
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-6 sm:py-8 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
  <!-- Sidebar: sticky column on desktop, collapsible on mobile -->
  <div class="lg:sticky lg:top-20 lg:self-start">
    <LibrarySidebar v-model:collection-id="collectionId" v-model:tag="tag" class="hidden lg:block" />
    <details class="mb-4 rounded-xl bg-white p-3 ring-1 ring-slate-200 lg:hidden">
      <summary class="cursor-pointer text-sm font-medium text-slate-700">
        Collections &amp; tags<span v-if="activeCollection"> · {{ activeCollection.name }}</span>
      </summary>
      <LibrarySidebar v-model:collection-id="collectionId" v-model:tag="tag" class="mt-3" />
    </details>
  </div>

  <section class="min-w-0">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">
          <template v-if="activeCollection">{{ activeCollection.icon ?? '📁' }} {{ activeCollection.name }}</template>
          <template v-else>{{ me?.name ? `Hi ${me.name.split(' ')[0]}` : 'Your library' }}</template>
        </h1>
        <PlanUsage v-if="me?.plan === 'FREE' && !activeCollection" />
      </div>
      <BaseButton v-if="view === 'trash' && data?.total" variant="secondary" :loading="emptyTrash.isPending.value" @click="onEmptyTrash">
        Empty trash
      </BaseButton>
    </div>

    <StatsOverview v-if="!searchQuery && view === 'all' && !isFiltered" />

    <!-- view tabs (hidden while searching) -->
    <nav v-if="!searchQuery" class="mt-5 flex gap-1 border-b border-slate-200" aria-label="Views">
      <button
        v-for="v in views"
        :key="v.value"
        type="button"
        class="-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium"
        :class="view === v.value ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'"
        :aria-current="view === v.value ? 'page' : undefined"
        @click="view = v.value"
      >
        {{ v.label }}
      </button>
    </nav>

    <!-- filters -->
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <button
        type="button"
        class="chip"
        :class="!type && 'chip-active'"
        @click="type = undefined"
      >
        All types
      </button>
      <button
        v-for="t in RESOURCE_TYPES"
        :key="t.value"
        type="button"
        class="chip"
        :class="type === t.value && 'chip-active'"
        @click="type = type === t.value ? undefined : t.value"
      >
        {{ t.icon }} {{ t.label }}
      </button>
      <button v-if="tag && !searchQuery" type="button" class="chip chip-active" @click="tag = undefined">#{{ tag }} ✕</button>
    </div>

    <SearchResults v-if="searchQuery" class="mt-6" :q="searchQuery" :type="type" @tag="tag = $event; $router.replace({ name: 'dashboard' })" />

    <!-- list -->
    <div v-else class="mt-6">
      <div v-if="isPending" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div v-for="i in 6" :key="i" class="h-40 animate-pulse rounded-xl bg-slate-200/60" />
      </div>
      <p v-else-if="isError" role="alert" class="text-red-600">Couldn’t load your items: {{ error?.message }}</p>
      <ResourceEmptyState v-else-if="!data?.items.length" :view="view" :filtered="isFiltered" />
      <template v-else>
        <div class="grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3" :class="isPlaceholderData && 'opacity-60'">
          <ResourceCard v-for="r in data.items" :key="r.id" :resource="r" @tag="tag = $event" />
        </div>
        <div v-if="totalPages > 1" class="mt-8 flex items-center justify-center gap-3 text-sm">
          <BaseButton variant="secondary" :disabled="page <= 1" @click="page--">Previous</BaseButton>
          <span class="text-slate-600">Page {{ page }} of {{ totalPages }}</span>
          <BaseButton variant="secondary" :disabled="page >= totalPages" @click="page++">Next</BaseButton>
        </div>
      </template>
    </div>
  </section>
  </div>
</template>

<style scoped>
@reference "@/assets/main.css";
.chip {
  @apply rounded-full bg-white px-3 py-1 text-sm text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300;
}
.chip-active {
  @apply bg-slate-900 text-white ring-slate-900 hover:ring-slate-900;
}
</style>
