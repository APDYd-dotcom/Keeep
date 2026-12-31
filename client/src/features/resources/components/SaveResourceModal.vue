<script setup lang="ts">
import { storeToRefs } from 'pinia';
import BaseModal from '@/components/ui/BaseModal.vue';
import { useUiStore } from '@/stores/ui';
import ResourceForm from './ResourceForm.vue';

const ui = useUiStore();
const { isSaveModalOpen, editing, initialType } = storeToRefs(ui);
</script>

<template>
  <BaseModal v-model:open="isSaveModalOpen" :title="editing ? 'Edit item' : 'Save something'">
    <!-- key: fresh form state for every open / item -->
    <ResourceForm
      :key="editing?.id ?? `new-${initialType}`"
      :resource="editing"
      :initial-type="initialType"
      @done="ui.closeSaveModal"
    />
  </BaseModal>
</template>
