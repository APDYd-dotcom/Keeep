<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core';
import { computed } from 'vue';
import { useStats } from '@/composables/useStats';
import { RESOURCE_TYPES, STATUSES, STATUS_META } from '@/features/resources/constants';
import { resourcesApi } from '@/features/resources/api';
import { useUiStore } from '@/stores/ui';
import type { Resource } from '@/types/api';
import DailySavesChart from './DailySavesChart.vue';
import MeterBar from './MeterBar.vue';

const open = useLocalStorage('keeep:overview-open', true);
const { data: stats, isError } = useStats();
const ui = useUiStore();

const TYPE_ICON = Object.fromEntries(RESOURCE_TYPES.map((t) => [t.value, t.icon]));
const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });

const tiles = computed(() =>
  stats.value
    ? [
        { label: 'Items', value: stats.value.totals.items },
        { label: 'Saved this week', value: stats.value.thisWeek.saved },
        { label: 'Opened this week', value: stats.value.thisWeek.opened },
        { label: 'In progress', value: stats.value.byStatus.IN_PROGRESS },
      ]
    : [],
);
const pipelineTotal = computed(() => (stats.value ? Object.values(stats.value.byStatus).reduce((a, b) => a + b, 0) : 0));

function openResource(r: Resource) {
  if (r.url) {
    void resourcesApi.open(r.id).catch(() => {});
    window.open(r.url, '_blank', 'noopener,noreferrer');
  } else {
    ui.openEditModal(r);
  }
}
</script>

<template>
  <section v-if="stats && stats.totals.items > 0 && !isError" class="mt-5" aria-labelledby="overview-heading">
    <div class="flex items-center justify-between">
      <h2 id="overview-heading" class="text-sm font-semibold text-slate-700">Overview</h2>
      <button type="button" class="text-xs text-slate-500 hover:text-slate-800" :aria-expanded="open" @click="open = !open">
        {{ open ? 'Hide' : 'Show' }}
      </button>
    </div>

    <div v-if="open" class="mt-3 space-y-4">
      <!-- KPI row -->
      <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div v-for="t in tiles" :key="t.label" class="rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200">
          <p class="text-xs text-slate-500">{{ t.label }}</p>
          <p class="mt-1 text-2xl font-semibold text-slate-900">{{ compact.format(t.value) }}</p>
        </div>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <div class="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h3 class="text-sm font-medium text-slate-700">Saved in the last 7 days</h3>
          <DailySavesChart class="mt-4" :days="stats.dailySaves" />
        </div>

        <div class="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <h3 class="text-sm font-medium text-slate-700">Learning status</h3>
          <ul class="mt-4 space-y-3">
            <li v-for="s in STATUSES" :key="s.value" class="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-3 text-sm">
              <span class="text-slate-600">{{ s.label }}</span>
              <MeterBar :value="stats.byStatus[s.value]" :max="pipelineTotal" :label="`${s.label}: ${stats.byStatus[s.value]} of ${pipelineTotal}`" />
              <span class="text-right tabular-nums text-slate-700">{{ stats.byStatus[s.value] }}</span>
            </li>
          </ul>
          <p class="mt-4 text-xs text-slate-500">
            {{ RESOURCE_TYPES.map((t) => `${t.icon} ${stats!.byType[t.value]}`).join('  ·  ') }}
            <span v-if="stats.totals.archived"> · {{ stats.totals.archived }} archived (not counted above)</span>
          </p>
        </div>
      </div>

      <!-- Continue learning -->
      <div v-if="stats.continueLearning.length" class="rounded-xl bg-white p-4 ring-1 ring-slate-200">
        <h3 class="text-sm font-medium text-slate-700">Pick up where you left off</h3>
        <ul class="mt-2 divide-y divide-slate-100">
          <li v-for="r in stats.continueLearning" :key="r.id">
            <button type="button" class="flex w-full items-center gap-3 py-2 text-left text-sm hover:text-brand-600" @click="openResource(r)">
              <span aria-hidden="true">{{ TYPE_ICON[r.type] }}</span>
              <span class="min-w-0 flex-1 truncate">{{ r.title }}</span>
              <span class="shrink-0 rounded-full px-2 py-0.5 text-xs" :class="STATUS_META[r.status].class">
                {{ STATUS_META[r.status].label }}
              </span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
