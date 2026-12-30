<script setup lang="ts">
import { computed } from 'vue';

// Renders server highlights ("… ⟦match⟧ …") as text + <mark>. No v-html, so
// whatever the user saved can never become markup.
const props = defineProps<{ text: string }>();

const parts = computed(() =>
  props.text.split(/(⟦[^⟧]*⟧)/).filter(Boolean).map((part) =>
    part.startsWith('⟦') ? { mark: true, text: part.slice(1, -1) } : { mark: false, text: part },
  ),
);
</script>

<template>
  <span><template v-for="(p, i) in parts" :key="i"><mark v-if="p.mark" class="rounded bg-amber-200/70 px-0.5 text-inherit">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span>
</template>
