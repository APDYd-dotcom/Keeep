<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import { z } from 'zod';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import BaseTextarea from '@/components/ui/BaseTextarea.vue';
import { useCreateResource, useUpdateResource } from '@/composables/useResources';
import { ApiError } from '@/lib/api';
import { zodSchema } from '@/lib/forms';
import type { DuplicateRef, Resource, ResourceType } from '@/types/api';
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
const { defineField, handleSubmit, errors, isSubmitting, values } = useForm({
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

const contentLabel = computed(
  () => ({ LINK: 'Notes', PROMPT: 'Prompt', NOTE: 'Note', SNIPPET: 'Code' })[values.type ?? 'LINK'],
);

// Duplicate warning while typing/pasting a URL (warn, never block).
const duplicates = ref<DuplicateRef[]>([]);
watchDebounced(
  () => values.url,
  async (value) => {
    duplicates.value = [];
    if (values.type !== 'LINK' || !value || !isHttpUrl(value) || value === r?.url) return;
    try {
      duplicates.value = (await resourcesApi.checkDuplicate(value.trim())).filter((d) => d.id !== r?.id);
    } catch {
      /* non-blocking */
    }
  },
  { debounce: 400, immediate: true },
);

const create = useCreateResource();
const update = useUpdateResource();
const serverError = ref<string>();

const onSubmit = handleSubmit(async (v) => {
  serverError.value = undefined;
  const isLink = v.type === 'LINK';
  const input = {
    type: v.type,
    url: isLink ? v.url.trim() : null,
    // Empty title: server derives it on create, keeps the current one on edit.
    title: v.title || undefined,
    description: v.description || null,
    content: v.content || null,
    language: v.type === 'SNIPPET' ? v.language || null : null,
    tags: parseTags(v.tags),
    status: v.status,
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

    <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ serverError }}</p>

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

    <BaseTextarea
      v-model="content"
      v-bind="contentAttrs"
      :label="contentLabel"
      :rows="type === 'LINK' ? 2 : 6"
      :mono="type === 'SNIPPET'"
      :placeholder="type === 'PROMPT' ? 'You are an expert…' : ''"
      :error="errors.content"
    />

    <!-- Filled automatically by metadata fetch later; only shown when it has content -->
    <BaseTextarea
      v-if="type === 'LINK' && resource?.description"
      v-model="description"
      v-bind="descriptionAttrs"
      label="Description"
      :rows="2"
      :error="errors.description"
    />

    <div class="grid gap-4 sm:grid-cols-2">
      <BaseInput v-model="tags" v-bind="tagsAttrs" label="Tags" placeholder="vue, typescript" />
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
    </div>

    <div class="flex items-center justify-between gap-3 pt-2">
      <span class="hidden text-xs text-slate-400 sm:block">Ctrl/⌘ + Enter to save</span>
      <BaseButton type="submit" :loading="isSubmitting" class="ml-auto">
        {{ isEdit ? 'Save changes' : 'Save' }}
      </BaseButton>
    </div>
  </form>
</template>
