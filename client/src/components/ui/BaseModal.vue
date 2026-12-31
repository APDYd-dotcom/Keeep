<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';

// Native <dialog>: focus trap, Esc to close and inert background for free.
const open = defineModel<boolean>('open', { required: true });
defineProps<{ title: string }>();

const dialog = useTemplateRef('dialog');

watch(
  open,
  (value) => {
    if (!dialog.value) return;
    if (value && !dialog.value.open) dialog.value.showModal();
    if (!value && dialog.value.open) dialog.value.close();
  },
  { flush: 'post' },
);

function onBackdrop(e: MouseEvent) {
  if (e.target === dialog.value) open.value = false;
}
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 shadow-xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    :aria-label="title"
    @close="open = false"
    @click="onBackdrop"
  >
    <div v-if="open" class="p-5 sm:p-6">
      <div class="mb-4 flex items-center justify-between">
        <h2 class="text-lg font-semibold">{{ title }}</h2>
        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Close"
          @click="open = false"
        >
          ✕
        </button>
      </div>
      <slot />
    </div>
  </dialog>
</template>
