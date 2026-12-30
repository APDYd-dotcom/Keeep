import { defineStore } from 'pinia';
import { ref, shallowRef } from 'vue';
import type { Resource, ResourceType } from '@/types/api';

// UI-only state. Server data belongs in TanStack Query, not Pinia.
export const useUiStore = defineStore('ui', () => {
  const isSaveModalOpen = ref(false);
  /** null = creating; otherwise the resource being edited. */
  const editing = shallowRef<Resource | null>(null);
  const initialType = ref<ResourceType>('LINK');

  function openSaveModal(type: ResourceType = 'LINK') {
    editing.value = null;
    initialType.value = type;
    isSaveModalOpen.value = true;
  }
  function openEditModal(resource: Resource) {
    editing.value = resource;
    isSaveModalOpen.value = true;
  }
  function closeSaveModal() {
    isSaveModalOpen.value = false;
  }

  return { isSaveModalOpen, editing, initialType, openSaveModal, openEditModal, closeSaveModal };
});
