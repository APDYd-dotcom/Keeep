<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { useUiStore } from '@/stores/ui';

const ui = useUiStore();
</script>

<template>
  <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
    <div class="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
      <RouterLink to="/" class="text-lg font-bold tracking-tight text-brand-600">Keeep</RouterLink>
      <button
        type="button"
        class="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
        @click="ui.openSaveModal"
      >
        + Save
      </button>
    </div>
  </header>
</template>
