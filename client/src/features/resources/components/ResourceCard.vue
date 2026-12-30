<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDeleteResource, useRestoreResource, useTrashResource, useUpdateResource } from '@/composables/useResources';
import { useUiStore } from '@/stores/ui';
import type { LearningStatus, Resource, ResourceInput } from '@/types/api';
import HighlightedText from '@/features/search/components/HighlightedText.vue';
import { resourcesApi } from '../api';
import { STATUSES, STATUS_META, TYPE_META } from '../constants';

const props = defineProps<{ resource: Resource; highlight?: string | null }>();
const emit = defineEmits<{ tag: [name: string] }>();

const ui = useUiStore();
const update = useUpdateResource();
const trash = useTrashResource();
const restore = useRestoreResource();
const destroy = useDeleteResource();

const r = computed(() => props.resource);
const preview = computed(() => {
  const text = r.value.description ?? r.value.content ?? '';
  // Title derived from the first line? Don't repeat that line in the preview.
  const [first, ...rest] = text.trim().split('\n');
  return first?.trim() === r.value.title ? rest.join('\n').trim() : text;
});
const domain = computed(() => (r.value.url ? new URL(r.value.url).hostname.replace(/^www\./, '') : null));

const thumbFailed = ref(false);
const patch = (input: ResourceInput) => update.mutate({ id: r.value.id, input });
const onOpen = () => void resourcesApi.open(r.value.id).catch(() => {});

function deleteForever() {
  if (confirm(`Delete “${r.value.title}” forever? This can’t be undone.`)) destroy.mutate(r.value.id);
}

async function copyContent() {
  if (r.value.content) await navigator.clipboard.writeText(r.value.content);
  onOpen();
}
</script>

<template>
  <article
    class="group relative flex flex-col rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md"
    :class="r.isPinned && 'ring-brand-500/40'"
  >
    <a
      v-if="r.thumbnailUrl && r.url && !thumbFailed"
      :href="r.url"
      target="_blank"
      rel="noopener noreferrer"
      tabindex="-1"
      aria-hidden="true"
      class="-mx-4 -mt-4 mb-3 block overflow-hidden rounded-t-xl bg-slate-100"
      @click="onOpen"
    >
      <img
        :src="r.thumbnailUrl"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        class="aspect-[1.91/1] w-full object-cover transition group-hover:scale-[1.02]"
        @error="thumbFailed = true"
      />
    </a>
    <header class="flex items-start gap-2">
      <span class="mt-0.5 text-lg" :title="TYPE_META[r.type].label" aria-hidden="true">{{ TYPE_META[r.type].icon }}</span>
      <div class="min-w-0 flex-1">
        <h3 class="font-medium leading-snug text-slate-900">
          <a
            v-if="r.url"
            :href="r.url"
            target="_blank"
            rel="noopener noreferrer"
            class="line-clamp-2 hover:text-brand-600 hover:underline"
            @click="onOpen"
          >
            {{ r.title }}
          </a>
          <button v-else type="button" class="line-clamp-2 text-left hover:text-brand-600" @click="ui.openEditModal(r)">
            {{ r.title }}
          </button>
        </h3>
        <p v-if="domain" class="truncate text-xs text-slate-500">{{ domain }}</p>
      </div>
      <span v-if="r.isPinned" class="text-xs text-brand-600" title="Pinned">📌</span>
    </header>

    <pre
      v-if="r.type === 'SNIPPET' && r.content && !highlight"
      class="mt-3 line-clamp-4 overflow-hidden rounded-lg bg-slate-900 p-3 font-mono text-xs text-slate-100"
    >{{ r.content }}</pre>
    <p v-else-if="highlight" class="mt-2 line-clamp-3 text-sm text-slate-600"><HighlightedText :text="highlight" /></p>
    <p v-else-if="preview" class="mt-2 line-clamp-3 whitespace-pre-line text-sm text-slate-600">{{ preview }}</p>

    <div v-if="r.tags.length" class="mt-3 flex flex-wrap gap-1.5">
      <button
        v-for="t in r.tags"
        :key="t.id"
        type="button"
        class="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-500 hover:text-white"
        @click="emit('tag', t.name)"
      >
        #{{ t.name }}
      </button>
    </div>

    <footer class="mt-auto flex flex-wrap items-center gap-1 pt-4">
      <template v-if="!r.isTrashed">
        <select
          :value="r.status"
          aria-label="Learning status"
          class="mr-auto cursor-pointer rounded-full border-0 py-0.5 pl-2 pr-7 text-xs font-medium focus:ring-2 focus:ring-brand-600"
          :class="STATUS_META[r.status].class"
          @change="patch({ status: ($event.target as HTMLSelectElement).value as LearningStatus })"
        >
          <option v-for="s in STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>

        <button
          v-if="r.type === 'PROMPT' || r.type === 'SNIPPET'"
          type="button" class="icon-btn" title="Copy" aria-label="Copy content" @click="copyContent"
        >📋</button>
        <button
          type="button" class="icon-btn" :aria-pressed="r.isFavorite"
          :title="r.isFavorite ? 'Unfavorite' : 'Favorite'" :aria-label="r.isFavorite ? 'Unfavorite' : 'Favorite'"
          @click="patch({ isFavorite: !r.isFavorite })"
        >{{ r.isFavorite ? '★' : '☆' }}</button>
        <button
          type="button" class="icon-btn" :aria-pressed="r.isPinned"
          :title="r.isPinned ? 'Unpin' : 'Pin'" :aria-label="r.isPinned ? 'Unpin' : 'Pin'"
          @click="patch({ isPinned: !r.isPinned })"
        >📌</button>
        <button
          type="button" class="icon-btn"
          :title="r.isArchived ? 'Unarchive' : 'Archive'" :aria-label="r.isArchived ? 'Unarchive' : 'Archive'"
          @click="patch({ isArchived: !r.isArchived })"
        >🗄️</button>
        <button type="button" class="icon-btn" title="Edit" aria-label="Edit" @click="ui.openEditModal(r)">✏️</button>
        <button type="button" class="icon-btn" title="Move to trash" aria-label="Move to trash" @click="trash.mutate(r.id)">🗑️</button>
      </template>
      <template v-else>
        <span class="mr-auto text-xs text-slate-500">
          Trashed {{ r.trashedAt ? new Date(r.trashedAt).toLocaleDateString() : '' }}
        </span>
        <button type="button" class="rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50" @click="restore.mutate(r.id)">
          Restore
        </button>
        <button type="button" class="rounded-lg px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50" @click="deleteForever">
          Delete forever
        </button>
      </template>
    </footer>
  </article>
</template>

<style scoped>
@reference "@/assets/main.css";
.icon-btn {
  @apply rounded-lg p-1.5 text-sm leading-none text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600;
}
</style>
