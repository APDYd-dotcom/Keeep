<script setup lang="ts">
import BaseButton from '@/components/ui/BaseButton.vue';
import { useUiStore } from '@/stores/ui';
import type { ResourceView } from '@/types/api';

defineProps<{ view: ResourceView; filtered: boolean }>();
const ui = useUiStore();

const steps = [
  { type: 'LINK', icon: '🔗', title: 'Save a link', text: 'A video, repo or article you want to learn from.' },
  { type: 'PROMPT', icon: '✨', title: 'Keep a prompt', text: 'That AI prompt that finally worked. Never lose it again.' },
  { type: 'NOTE', icon: '📝', title: 'Write a note', text: 'One thing you learned today, in your own words.' },
] as const;
</script>

<template>
  <div v-if="filtered" class="py-16 text-center text-slate-500">Nothing matches these filters.</div>

  <div v-else-if="view === 'all'" class="py-10">
    <div class="text-center">
      <h2 class="text-xl font-semibold">Save your first 3 items</h2>
      <p class="mt-1 text-slate-600">
        Press <kbd class="rounded border border-slate-300 bg-white px-1.5 text-xs">N</kbd> anytime to save something.
      </p>
    </div>
    <div class="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-3">
      <button
        v-for="(s, i) in steps"
        :key="s.type"
        type="button"
        class="rounded-xl border-2 border-dashed border-slate-300 p-5 text-left transition hover:border-brand-500 hover:bg-white"
        @click="ui.openSaveModal(s.type)"
      >
        <span class="text-2xl" aria-hidden="true">{{ s.icon }}</span>
        <p class="mt-2 font-medium">{{ i + 1 }}. {{ s.title }}</p>
        <p class="mt-1 text-sm text-slate-600">{{ s.text }}</p>
      </button>
    </div>
    <div class="mt-8 text-center">
      <BaseButton @click="ui.openSaveModal()">+ Save something</BaseButton>
    </div>
  </div>

  <div v-else class="py-16 text-center text-slate-500">
    <template v-if="view === 'favorites'">No favorites yet. Tap ☆ on anything you love.</template>
    <template v-else-if="view === 'archived'">Nothing archived. Archive items you’re done with to declutter.</template>
    <template v-else>Trash is empty.</template>
  </div>
</template>
