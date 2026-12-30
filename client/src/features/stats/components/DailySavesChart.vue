<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{ days: { day: string; count: number }[] }>();

const parse = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d);
};
const weekday = (day: string) => parse(day).toLocaleDateString(undefined, { weekday: 'short' });
const fullDate = (day: string) => parse(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const plural = (n: number) => `${n} item${n === 1 ? '' : 's'}`;

// Top of the scale: a clean number at or above the max, so the gridline label is honest.
const top = computed(() => {
  const max = Math.max(0, ...props.days.map((d) => d.count));
  if (max <= 4) return 4;
  const step = max <= 10 ? 2 : max <= 50 ? 10 : 50;
  return Math.ceil(max / step) * step;
});
const lastIndex = computed(() => props.days.length - 1);
const active = ref<number>();
</script>

<template>
  <figure>
    <div class="relative h-32">
      <!-- recessive scale: a single top gridline with its value; baseline below -->
      <div class="pointer-events-none absolute inset-x-0 top-0 border-t border-slate-100">
        <span class="absolute -top-2 left-0 bg-white pr-1 text-[10px] tabular-nums text-slate-400">{{ top }}</span>
      </div>
      <div class="absolute inset-0 flex items-end border-b border-slate-200 pl-6">
        <div
          v-for="(d, i) in days"
          :key="d.day"
          class="relative flex h-full flex-1 cursor-default items-end justify-center outline-none focus-visible:bg-slate-50"
          tabindex="0"
          :aria-label="`${fullDate(d.day)}: ${plural(d.count)} saved`"
          @mouseenter="active = i"
          @mouseleave="active = undefined"
          @focus="active = i"
          @blur="active = undefined"
        >
          <!-- value only on today's column; the tooltip and table carry the rest -->
          <span
            v-if="i === lastIndex && d.count > 0"
            class="absolute text-xs font-medium tabular-nums text-slate-700"
            :style="{ bottom: `calc(${(d.count / top) * 100}% + 4px)` }"
          >
            {{ d.count }}
          </span>
          <div
            class="w-full max-w-6 rounded-t-[4px] transition-[height] duration-500"
            :class="active === i ? 'bg-brand-700' : 'bg-brand-600'"
            :style="{ height: `${(d.count / top) * 100}%` }"
          />
          <div
            v-if="active === i"
            role="tooltip"
            class="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow"
          >
            {{ fullDate(d.day) }} · <strong>{{ plural(d.count) }}</strong>
          </div>
        </div>
      </div>
    </div>
    <div class="flex pl-6 pt-1.5" aria-hidden="true">
      <span
        v-for="(d, i) in days"
        :key="d.day"
        class="flex-1 text-center text-[11px]"
        :class="i === lastIndex ? 'font-medium text-slate-700' : 'text-slate-400'"
      >
        {{ i === lastIndex ? 'Today' : weekday(d.day) }}
      </span>
    </div>
    <table class="sr-only">
      <caption>Items saved per day, last 7 days</caption>
      <thead><tr><th scope="col">Day</th><th scope="col">Saved</th></tr></thead>
      <tbody>
        <tr v-for="d in days" :key="d.day"><td>{{ fullDate(d.day) }}</td><td>{{ d.count }}</td></tr>
      </tbody>
    </table>
  </figure>
</template>
