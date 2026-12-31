<script setup lang="ts">
import { onKeyStroke, useDebounceFn } from '@vueuse/core';
import { ref, useTemplateRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const input = useTemplateRef('input');
const query = ref(typeof route.query.q === 'string' ? route.query.q : '');

// Keep the box in sync when the URL changes (back button, tag click, …).
watch(
  () => route.query.q,
  (q) => {
    const next = typeof q === 'string' ? q : '';
    if (next !== query.value.trim()) query.value = next;
  },
);

const pushQuery = useDebounceFn((q: string) => {
  const trimmed = q.trim();
  const current = typeof route.query.q === 'string' ? route.query.q : '';
  if (trimmed === current) return;
  const { q: _old, ...rest } = route.query;
  void router.replace({ name: 'dashboard', query: trimmed ? { ...rest, q: trimmed } : rest });
}, 250);

watch(query, (q) => void pushQuery(q));

function clear() {
  query.value = '';
  input.value?.focus();
}

// "/" or Ctrl/⌘+K focuses search from anywhere (unless typing elsewhere).
onKeyStroke(['/', 'k', 'K'], (e) => {
  const el = e.target as HTMLElement | null;
  const typing = el?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName ?? '');
  const isShortcut = e.key === '/' ? !typing && !e.metaKey && !e.ctrlKey : e.metaKey || e.ctrlKey;
  if (!isShortcut || document.querySelector('dialog[open]')) return;
  e.preventDefault();
  input.value?.focus();
  input.value?.select();
});
</script>

<template>
  <div class="relative w-full max-w-md">
    <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400" aria-hidden="true">⌕</span>
    <input
      ref="input"
      v-model="query"
      type="search"
      enterkeyhint="search"
      placeholder="Search everything…"
      aria-label="Search your library"
      class="block w-full rounded-lg border-0 bg-slate-100 py-2 pl-8 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-brand-600 [&::-webkit-search-cancel-button]:hidden"
      @keydown.esc="query ? clear() : input?.blur()"
    />
    <button
      v-if="query"
      type="button"
      class="absolute inset-y-0 right-2 my-auto h-6 rounded px-1.5 text-xs text-slate-500 hover:bg-slate-200"
      aria-label="Clear search"
      @click="clear"
    >
      ✕
    </button>
    <kbd
      v-else
      class="pointer-events-none absolute inset-y-0 right-2 my-auto hidden h-5 items-center rounded border border-slate-300 bg-white px-1.5 text-[10px] text-slate-500 sm:flex"
    >
      Ctrl K
    </kbd>
  </div>
</template>
