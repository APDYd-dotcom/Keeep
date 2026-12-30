<script setup lang="ts">
import { useMe } from '@/composables/useMe';

const { data: me, isPending, isError, error } = useMe();
</script>

<template>
  <section class="mx-auto max-w-5xl px-4 py-10">
    <p v-if="isPending" class="text-slate-500">Loading…</p>
    <p v-else-if="isError" role="alert" class="text-red-600">Couldn't load your account: {{ error?.message }}</p>
    <template v-else-if="me">
      <h1 class="text-2xl font-bold tracking-tight">Hi {{ me.name ?? me.email }} 👋</h1>
      <p class="mt-1 text-slate-600">
        You're on the <strong>{{ me.plan === 'PRO' ? 'Pro' : 'Free' }}</strong> plan. Your saved items will show up here.
      </p>
    </template>
  </section>
</template>
