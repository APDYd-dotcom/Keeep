import { defineStore } from 'pinia';
import { ref } from 'vue';

// UI-only state. Server data belongs in TanStack Query, not Pinia.
export const useUiStore = defineStore('ui', () => {
  const isSaveModalOpen = ref(false);
  const openSaveModal = () => (isSaveModalOpen.value = true);
  const closeSaveModal = () => (isSaveModalOpen.value = false);
  return { isSaveModalOpen, openSaveModal, closeSaveModal };
});
