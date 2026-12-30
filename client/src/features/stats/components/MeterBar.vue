<script setup lang="ts">
import { computed } from 'vue';

// Fill and track come from the same ramp, so the state reads across the whole bar.
const TONES = {
  brand: { fill: 'bg-brand-600', track: 'bg-brand-50' },
  warning: { fill: 'bg-amber-400', track: 'bg-amber-100' },
  danger: { fill: 'bg-red-600', track: 'bg-red-100' },
} as const;

const props = withDefaults(defineProps<{ value: number; max: number; tone?: keyof typeof TONES; label: string }>(), {
  tone: 'brand',
});
const pct = computed(() => (props.max > 0 ? Math.min(100, (props.value / props.max) * 100) : 0));
</script>

<template>
  <div
    class="h-2 w-full overflow-hidden rounded-full"
    :class="TONES[tone].track"
    role="meter"
    :aria-label="label"
    :aria-valuenow="value"
    aria-valuemin="0"
    :aria-valuemax="max"
  >
    <div class="h-full rounded-full transition-[width] duration-500" :class="TONES[tone].fill" :style="{ width: `${pct}%` }" />
  </div>
</template>
