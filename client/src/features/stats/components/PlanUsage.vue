<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useStats } from '@/composables/useStats';
import MeterBar from './MeterBar.vue';

const { data: stats } = useStats();
const plan = computed(() => (stats.value?.plan.limit ? stats.value.plan : null));
const ratio = computed(() => (plan.value ? plan.value.used / plan.value.limit! : 0));
const tone = computed(() => (ratio.value >= 1 ? 'danger' : ratio.value >= 0.8 ? 'warning' : 'brand'));
</script>

<template>
  <div v-if="plan" class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
    <MeterBar class="w-24 shrink-0" :value="plan.used" :max="plan.limit!" :tone="tone" :label="`${plan.used} of ${plan.limit} items used`" />
    <span class="whitespace-nowrap">
      <template v-if="ratio >= 1"><span class="font-medium text-red-700">Limit reached:</span> </template>
      {{ plan.used }} / {{ plan.limit }} items<span class="hidden sm:inline"> on Free</span>
    </span>
    <RouterLink :to="{ name: 'billing' }" class="font-medium text-brand-600 hover:underline">Upgrade</RouterLink>
  </div>
</template>
