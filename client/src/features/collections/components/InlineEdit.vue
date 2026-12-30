<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue';

// Small inline text field: Enter saves, Esc/blur cancels.
const props = defineProps<{ value?: string; placeholder?: string; maxlength?: number }>();
const emit = defineEmits<{ save: [value: string]; cancel: [] }>();

const text = ref(props.value ?? '');
const input = useTemplateRef('input');
let done = false;

onMounted(() => {
  input.value?.focus();
  input.value?.select();
});

function save() {
  const v = text.value.trim();
  done = true;
  if (v && v !== props.value) emit('save', v);
  else emit('cancel');
}
function cancel() {
  if (done) return;
  done = true;
  emit('cancel');
}
</script>

<template>
  <input
    ref="input"
    v-model="text"
    :placeholder="placeholder"
    :maxlength="maxlength ?? 60"
    class="w-full rounded-md border-0 bg-white px-2 py-1 text-sm ring-1 ring-brand-500 focus:ring-2 focus:ring-brand-600"
    @keydown.enter.prevent="save"
    @keydown.esc.stop.prevent="cancel"
    @blur="cancel"
  />
</template>
