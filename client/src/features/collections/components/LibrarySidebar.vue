<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  useCollections,
  useCreateCollection,
  useDeleteCollection,
  useDeleteTag,
  useRenameTag,
  useTags,
  useUpdateCollection,
} from '@/composables/useCollections';
import { ApiError } from '@/lib/api';
import InlineEdit from './InlineEdit.vue';

const collectionId = defineModel<string | undefined>('collectionId');
const tag = defineModel<string | undefined>('tag');

const { data: collections } = useCollections();
const { data: tags } = useTags();
const createCollection = useCreateCollection();
const updateCollection = useUpdateCollection();
const deleteCollection = useDeleteCollection();
const renameTag = useRenameTag();
const deleteTag = useDeleteTag();

const creating = ref(false);
const editingCollection = ref<string | null>(null);
const editingTag = ref<string | null>(null);
const showAllTags = ref(false);
const error = ref<string>();

const TAG_LIMIT = 12;
const visibleTags = computed(() => {
  const used = (tags.value ?? []).filter((t) => t.resourceCount > 0);
  return showAllTags.value ? used : used.slice(0, TAG_LIMIT);
});
const hiddenTagCount = computed(
  () => (tags.value ?? []).filter((t) => t.resourceCount > 0).length - visibleTags.value.length,
);

const fail = (err: unknown) => (error.value = err instanceof ApiError ? err.message : 'Something went wrong');

async function onCreate(name: string) {
  creating.value = false;
  error.value = undefined;
  try {
    const created = await createCollection.mutateAsync({ name });
    collectionId.value = created.id;
  } catch (err) {
    fail(err);
  }
}

async function onRenameCollection(id: string, name: string) {
  editingCollection.value = null;
  try {
    await updateCollection.mutateAsync({ id, name });
  } catch (err) {
    fail(err);
  }
}

function onDeleteCollection(id: string, name: string) {
  if (!confirm(`Delete the collection “${name}”? Its items are kept.`)) return;
  if (collectionId.value === id) collectionId.value = undefined;
  deleteCollection.mutate(id);
}

async function onRenameTag(id: string, oldName: string, name: string) {
  editingTag.value = null;
  try {
    const { tag: renamed } = await renameTag.mutateAsync({ id, name });
    if (tag.value === oldName) tag.value = renamed.name;
  } catch (err) {
    fail(err);
  }
}

function onDeleteTag(id: string, name: string) {
  if (!confirm(`Remove #${name} from all items?`)) return;
  if (tag.value === name) tag.value = undefined;
  deleteTag.mutate(id);
}
</script>

<template>
  <aside class="space-y-6 text-sm">
    <p v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-red-700" @click="error = undefined">
      {{ error }}
    </p>

    <!-- Collections -->
    <section aria-labelledby="collections-heading">
      <div class="mb-1 flex items-center justify-between px-2">
        <h2 id="collections-heading" class="text-xs font-semibold uppercase tracking-wide text-slate-500">Collections</h2>
        <button
          type="button"
          class="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          aria-label="New collection"
          title="New collection"
          @click="creating = true"
        >
          ＋
        </button>
      </div>
      <ul class="space-y-0.5">
        <li>
          <button
            type="button"
            class="side-item"
            :class="!collectionId && 'side-item-active'"
            @click="collectionId = undefined"
          >
            <span aria-hidden="true">📚</span> <span class="flex-1 truncate text-left">Everything</span>
          </button>
        </li>
        <li v-for="c in collections" :key="c.id" class="group relative">
          <InlineEdit
            v-if="editingCollection === c.id"
            :value="c.name"
            @save="onRenameCollection(c.id, $event)"
            @cancel="editingCollection = null"
          />
          <template v-else>
            <button
              type="button"
              class="side-item pr-14"
              :class="collectionId === c.id && 'side-item-active'"
              @click="collectionId = c.id"
              @dblclick="editingCollection = c.id"
            >
              <span aria-hidden="true">{{ c.icon ?? '📁' }}</span>
              <span class="flex-1 truncate text-left">{{ c.name }}</span>
              <span class="text-xs text-slate-400 group-hover:invisible group-focus-within:invisible">{{ c.resourceCount }}</span>
            </button>
            <div class="absolute inset-y-0 right-1 hidden items-center group-hover:flex group-focus-within:flex">
              <button type="button" class="mini-btn" :aria-label="`Rename ${c.name}`" @click="editingCollection = c.id">✏️</button>
              <button type="button" class="mini-btn" :aria-label="`Delete ${c.name}`" @click="onDeleteCollection(c.id, c.name)">🗑️</button>
            </div>
          </template>
        </li>
        <li v-if="creating" class="px-1">
          <InlineEdit placeholder="Collection name" @save="onCreate" @cancel="creating = false" />
        </li>
      </ul>
      <button
        v-if="!collections?.length && !creating"
        type="button"
        class="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-slate-500 hover:bg-slate-100"
        @click="creating = true"
      >
        + Create your first collection
      </button>
    </section>

    <!-- Tags -->
    <section v-if="visibleTags.length" aria-labelledby="tags-heading">
      <h2 id="tags-heading" class="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Tags</h2>
      <ul class="space-y-0.5">
        <li v-for="t in visibleTags" :key="t.id" class="group relative">
          <InlineEdit
            v-if="editingTag === t.id"
            :value="t.name"
            :maxlength="32"
            @save="onRenameTag(t.id, t.name, $event)"
            @cancel="editingTag = null"
          />
          <template v-else>
            <button
              type="button"
              class="side-item pr-14"
              :class="tag === t.name && 'side-item-active'"
              @click="tag = tag === t.name ? undefined : t.name"
            >
              <span class="flex-1 truncate text-left">#{{ t.name }}</span>
              <span class="text-xs text-slate-400 group-hover:invisible group-focus-within:invisible">{{ t.resourceCount }}</span>
            </button>
            <div class="absolute inset-y-0 right-1 hidden items-center group-hover:flex group-focus-within:flex">
              <button type="button" class="mini-btn" :aria-label="`Rename tag ${t.name}`" title="Rename (renaming onto an existing tag merges them)" @click="editingTag = t.id">✏️</button>
              <button type="button" class="mini-btn" :aria-label="`Delete tag ${t.name}`" @click="onDeleteTag(t.id, t.name)">🗑️</button>
            </div>
          </template>
        </li>
      </ul>
      <button
        v-if="hiddenTagCount > 0 || showAllTags"
        type="button"
        class="mt-1 px-2 text-xs text-brand-600 hover:underline"
        @click="showAllTags = !showAllTags"
      >
        {{ showAllTags ? 'Show fewer' : `Show ${hiddenTagCount} more` }}
      </button>
    </section>
  </aside>
</template>

<style scoped>
@reference "@/assets/main.css";
.side-item {
  @apply flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-slate-700 hover:bg-slate-100;
}
.side-item-active {
  @apply bg-brand-50 font-medium text-brand-700 hover:bg-brand-50;
}
.mini-btn {
  @apply rounded p-1 text-xs leading-none hover:bg-slate-200;
}
</style>
