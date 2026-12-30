<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { z } from 'zod';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseTextarea from '@/components/ui/BaseTextarea.vue';
import { useCollections } from '@/composables/useCollections';
import { useCreateResource, useUpdateResource } from '@/composables/useResources';
import { ApiError } from '@/lib/api';
import { zodSchema } from '@/lib/forms';
import { useUiStore } from '@/stores/ui';
import type { DuplicateRef, LinkMetadata, Resource, ResourceType } from '@/types/api';
import { resourcesApi } from '../api';
import { RESOURCE_TYPES, STATUSES, parseTags } from '../constants';

const props = defineProps<{ resource: Resource | null; initialType: ResourceType }>();
const emit = defineEmits<{ done: [] }>();

const isEdit = computed(() => props.resource !== null);
const isHttpUrl = (v: string) => /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v.trim());

const schema = zodSchema(
  z
    .object({
      type: z.enum(['LINK', 'PROMPT', 'NOTE', 'SNIPPET']),
      url: z.string().trim(),
      title: z.string().trim().max(300, 'Max 300 characters'),
      description: z.string().max(2000, 'Max 2000 characters'),
      content: z.string().max(100_000),
      language: z.string().trim().max(32),
      tags: z.string(),
      status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'REVIEW_LATER']),
      collectionId: z.string(), // '' = no collection
    })
    .superRefine((v, ctx) => {
      if (v.type === 'LINK' && !isHttpUrl(v.url)) {
        ctx.addIssue({ code: 'custom', path: ['url'], message: 'Paste a link starting with http:// or https://' });
      }
      if ((v.type === 'PROMPT' || v.type === 'SNIPPET') && !v.content.trim()) {
        ctx.addIssue({ code: 'custom', path: ['content'], message: 'This can’t be empty' });
      }
      if (v.type === 'NOTE' && !v.content.trim() && !v.title) {
        ctx.addIssue({ code: 'custom', path: ['content'], message: 'Write something or add a title' });
      }
    }),
);

const r = props.resource;
const ui = useUiStore();
const { data: collections } = useCollections();
const { defineField, handleSubmit, errors, isSubmitting, values, setFieldValue } = useForm({
  validationSchema: schema,
  initialValues: {
    type: r?.type ?? props.initialType,
    url: r?.url ?? '',
    title: r?.title ?? '',
    description: r?.description ?? '',
    content: r?.content ?? '',
    language: r?.language ?? '',
    tags: r?.tags.map((t) => t.name).join(', ') ?? '',
    status: r?.status ?? 'NOT_STARTED',
    collectionId: r ? (r.collectionId ?? '') : (ui.activeCollectionId ?? ''),
  },
});

const [type] = defineField('type');
const [url, urlAttrs] = defineField('url');
const [title, titleAttrs] = defineField('title');
const [description, descriptionAttrs] = defineField('description');
const [content, contentAttrs] = defineField('content');
const [language, languageAttrs] = defineField('language');
const [tags, tagsAttrs] = defineField('tags');
const [status] = defineField('status');
const [collectionId] = defineField('collectionId');

const contentLabel = computed(
  () => ({ LINK: 'Notes', PROMPT: 'Prompt', NOTE: 'Note', SNIPPET: 'Code' })[values.type ?? 'LINK'],
);

// ---- Paste a URL -> duplicate warning + metadata autofill ----
const duplicates = ref<DuplicateRef[]>([]);
const preview = ref<LinkMetadata | null>(null);
const isFetchingMeta = ref(false);
const thumbnailUrl = ref<string | null>(r?.thumbnailUrl ?? null);
const showDescription = ref(Boolean(r?.description));

// What we last auto-filled per field. A field is only overwritten while the user
// hasn't changed it (still empty, or still exactly what we put there).
const autofilled = { title: '', description: '', tags: '' };
function fillIfUntouched(field: keyof typeof autofilled, next: string) {
  const current = values[field] ?? '';
  if (current === '' || current === autofilled[field]) {
    setFieldValue(field, next);
    autofilled[field] = next;
  }
}

function applyMetadata(meta: LinkMetadata) {
  preview.value = meta;
  thumbnailUrl.value = meta.thumbnailUrl;
  if (!meta.fetched) return; // keep the placeholder; the server derives a title from the URL
  if (meta.title) fillIfUntouched('title', meta.title);
  if (meta.description) {
    fillIfUntouched('description', meta.description);
    showDescription.value = true;
  }
  if (meta.suggestedTags.length) fillIfUntouched('tags', meta.suggestedTags.join(', '));
}

let lookupId = 0;
watchDebounced(
  () => values.url,
  async (value) => {
    const id = ++lookupId;
    duplicates.value = [];
    if (values.type !== 'LINK' || !value || !isHttpUrl(value) || value === r?.url) {
      if (!value) preview.value = null;
      isFetchingMeta.value = false;
      return;
    }
    const target = value.trim();
    isFetchingMeta.value = true;
    const [dups, meta] = await Promise.allSettled([resourcesApi.checkDuplicate(target), resourcesApi.metadata(target)]);
    if (id !== lookupId) return; // a newer URL was typed meanwhile
    isFetchingMeta.value = false;
    if (dups.status === 'fulfilled') duplicates.value = dups.value.filter((d) => d.id !== r?.id);
    if (meta.status === 'fulfilled') applyMetadata(meta.value); // failures are silent: saving still works
  },
  { debounce: 300, immediate: true },
);

const currentTags = computed(() => parseTags(values.tags ?? ''));
const extraSuggestions = computed(() =>
  (preview.value?.suggestedTags ?? []).filter((t) => !currentTags.value.includes(t)),
);
function addTag(tag: string) {
  setFieldValue('tags', [...currentTags.value, tag].join(', '));
}

const create = useCreateResource();
const update = useUpdateResource();
const serverError = ref<string>();
const limitReached = ref(false);

const onSubmit = handleSubmit(async (v) => {
  serverError.value = undefined;
  limitReached.value = false;
  const isLink = v.type === 'LINK';
  const input = {
    type: v.type,
    url: isLink ? v.url.trim() : null,
    // Empty title: server derives it on create, keeps the current one on edit.
    title: v.title || undefined,
    description: v.description || null,
    content: v.content || null,
    language: v.type === 'SNIPPET' ? v.language || null : null,
    thumbnailUrl: isLink ? thumbnailUrl.value : null,
    tags: parseTags(v.tags),
    status: v.status,
    collectionId: v.collectionId || null,
  };
  try {
    if (props.resource) {
      await update.mutateAsync({ id: props.resource.id, input });
    } else {
      await create.mutateAsync(input);
    }
    emit('done');
  } catch (err) {
    serverError.value = err instanceof ApiError ? err.message : 'Couldn’t save. Please try again.';
    limitReached.value = err instanceof ApiError && err.code === 'PLAN_LIMIT_REACHED';
  }
});

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void onSubmit();
}
</script>

<template>
  <form class="space-y-4" novalidate @submit="onSubmit" @keydown="onKeydown">
    <div role="radiogroup" aria-label="Type" class="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
      <button
        v-for="t in RESOURCE_TYPES"
        :key="t.value"
        type="button"
        role="radio"
        :aria-checked="type === t.value"
        class="rounded-lg px-2 py-1.5 text-sm font-medium transition"
        :class="type === t.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
        @click="type = t.value"
      >
        <span aria-hidden="true">{{ t.icon }}</span> {{ t.label }}
      </button>
    </div>

    <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ serverError }}
      <RouterLink v-if="limitReached" :to="{ name: 'billing' }" class="ml-1 font-medium underline" @click="ui.closeSaveModal()">
        See Pro
      </RouterLink>
    </p>

    <template v-if="type === 'LINK'">
      <BaseInput
        v-model="url"
        v-bind="urlAttrs"
        label="Link"
        type="url"
        inputmode="url"
        placeholder="https://…"
        autofocus
        :error="errors.url"
      />
      <p v-if="isFetchingMeta" class="flex items-center gap-2 text-sm text-slate-500" aria-live="polite">
        <span class="size-3.5 animate-spin rounded-full border-2 border-slate-400 border-r-transparent" aria-hidden="true" />
        Fetching details…
      </p>
      <div
        v-else-if="preview?.fetched && (preview.thumbnailUrl || preview.siteName)"
        class="flex items-center gap-3 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200"
      >
        <img
          v-if="preview.thumbnailUrl"
          :src="preview.thumbnailUrl"
          alt=""
          referrerpolicy="no-referrer"
          class="h-12 w-20 shrink-0 rounded object-cover"
          @error="thumbnailUrl = null"
        />
        <p class="min-w-0 text-xs text-slate-500">
          <span class="block truncate font-medium text-slate-700">{{ preview.siteName ?? preview.source }}</span>
          Details filled in. Edit anything you like.
        </p>
      </div>
      <div v-if="duplicates.length" class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
        <p class="font-medium">You already saved this link</p>
        <ul class="mt-1 space-y-0.5">
          <li v-for="d in duplicates" :key="d.id" class="truncate">
            “{{ d.title }}” · {{ new Date(d.createdAt).toLocaleDateString() }}
            <span v-if="d.isTrashed">(in trash)</span><span v-else-if="d.isArchived">(archived)</span>
          </li>
        </ul>
        <p class="mt-1 text-amber-800">You can still save it again.</p>
      </div>
    </template>

    <BaseInput
      v-model="title"
      v-bind="titleAttrs"
      label="Title"
      :placeholder="type === 'LINK' ? 'Optional, we’ll use the link' : 'Optional'"
      :autofocus="type !== 'LINK'"
      :error="errors.title"
    />

    <BaseInput
      v-if="type === 'SNIPPET'"
      v-model="language"
      v-bind="languageAttrs"
      label="Language"
      placeholder="ts, python, sql…"
      :error="errors.language"
    />

    <!-- Shown once metadata (or the saved item) provides one -->
    <BaseTextarea
      v-if="type === 'LINK' && showDescription"
      v-model="description"
      v-bind="descriptionAttrs"
      label="Description"
      :rows="2"
      :error="errors.description"
    />
    <BaseTextarea
      v-model="content"
      v-bind="contentAttrs"
      :label="contentLabel"
      :rows="type === 'LINK' ? 2 : 6"
      :mono="type === 'SNIPPET'"
      :placeholder="type === 'PROMPT' ? 'You are an expert…' : ''"
      :error="errors.content"
    />

    <div>
        <BaseInput v-model="tags" v-bind="tagsAttrs" label="Tags" placeholder="vue, typescript" />
        <div v-if="extraSuggestions.length" class="mt-1.5 flex flex-wrap items-center gap-1 text-xs text-slate-500">
          Suggested:
          <button
            v-for="t in extraSuggestions"
            :key="t"
            type="button"
            class="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700 hover:bg-brand-50 hover:text-brand-700"
            @click="addTag(t)"
          >
            +{{ t }}
          </button>
        </div>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label for="resource-status" class="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
        <select
          id="resource-status"
          v-model="status"
          class="block w-full rounded-lg border-0 bg-white px-3 py-2.5 text-slate-900 shadow-sm ring-1 ring-slate-300 focus:ring-2 focus:ring-brand-600"
        >
          <option v-for="s in STATUSES" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </div>
      <div>
        <label for="resource-collection" class="mb-1.5 block text-sm font-medium text-slate-700">Collection</label>
        <select
          id="resource-collection"
          v-model="collectionId"
          class="block w-full rounded-lg border-0 bg-white px-3 py-2.5 text-slate-900 shadow-sm ring-1 ring-slate-300 focus:ring-2 focus:ring-brand-600"
        >
          <option value="">No collection</option>
          <option v-for="c in collections" :key="c.id" :value="c.id">{{ c.icon ?? '📁' }} {{ c.name }}</option>
        </select>
      </div>
    </div>

    <div class="flex items-center justify-between gap-3 pt-2">
      <span class="hidden text-xs text-slate-400 sm:block">Ctrl/⌘ + Enter to save</span>
      <BaseButton type="submit" :loading="isSubmitting" class="ml-auto">
        {{ isEdit ? 'Save changes' : 'Save' }}
      </BaseButton>
    </div>
  </form>
</template>
