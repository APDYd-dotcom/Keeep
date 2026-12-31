<script setup lang="ts">
import { useHealth } from '@/composables/useHealth';

const { data, isPending, isError } = useHealth();
</script>

<template>
  <section class="mx-auto max-w-5xl px-4 py-16 text-center">
    <h1 class="text-4xl font-bold tracking-tight sm:text-5xl">Keep everything you learn.</h1>
    <p class="mx-auto mt-4 max-w-xl text-slate-600">
      Save links, prompts, notes and snippets in one place. Find them again in seconds.
    </p>

    <p class="mt-10 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm shadow-sm ring-1 ring-slate-200">
      <span
        class="size-2 rounded-full"
        :class="isPending ? 'bg-slate-300' : isError || data?.status !== 'ok' ? 'bg-red-500' : 'bg-emerald-500'"
      />
      <span v-if="isPending">Checking API…</span>
      <span v-else-if="isError">API unreachable</span>
      <span v-else>API {{ data?.status }} · database {{ data?.database }}</span>
    </p>
  </section>
</template>
