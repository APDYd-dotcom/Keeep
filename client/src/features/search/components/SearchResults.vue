<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import { useSearch } from '@/composables/useSearch';
import ResourceCard from '@/features/resources/components/ResourceCard.vue';
import type { ResourceType } from '@/types/api';

const props = defineProps<{ q: string; type?: ResourceType }>();
const emit = defineEmits<{ tag: [name: string] }>();

const page = ref(1);
watch(() => [props.q, props.type], () => (page.value = 1));

const params = computed(() => ({ q: props.q, type: props.type, page: page.value }));
const { data, isPending, isError, isPlaceholderData } = useSearch(params);
const totalPages = computed(() => Math.max(1, Math.ceil((data.value?.total ?? 0) / (data.value?.pageSize ?? 20))));
</script>

<template>
  <div>
    <p class="text-sm text-slate-500" aria-live="polite">
      <template v-if="isPending">Searching…</template>
      <template v-else-if="data">
        {{ data.total }} result{{ data.total === 1 ? '' : 's' }} for “<span class="font-medium text-slate-800">{{ q }}</span>”
      </template>
    </p>

    <p v-if="isError" role="alert" class="mt-4 text-red-600">Search failed. Please try again.</p>

    <div v-else-if="data && !data.items.length" class="py-16 text-center text-slate-500">
      <p>Nothing found.</p>
      <p class="mt-1 text-sm">Try fewer words, or use <code>"quotes"</code> for an exact phrase and <code>-word</code> to exclude.</p>
    </div>

    <template v-else-if="data">
      <div class="mt-4 grid gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3" :class="isPlaceholderData && 'opacity-60'">
        <ResourceCard
          v-for="hit in data.items"
          :key="hit.resource.id"
          :resource="hit.resource"
          :highlight="hit.highlight"
          @tag="emit('tag', $event)"
        />
      </div>
      <div v-if="totalPages > 1" class="mt-8 flex items-center justify-center gap-3 text-sm">
        <BaseButton variant="secondary" :disabled="page <= 1" @click="page--">Previous</BaseButton>
        <span class="text-slate-600">Page {{ page }} of {{ totalPages }}</span>
        <BaseButton variant="secondary" :disabled="page >= totalPages" @click="page++">Next</BaseButton>
      </div>
    </template>
  </div>
</template>
