<script setup lang="ts">
import { onKeyStroke } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import AppHeader from '@/components/layout/AppHeader.vue';
import SaveResourceModal from '@/features/resources/components/SaveResourceModal.vue';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';

const route = useRoute();
const router = useRouter();
const { isAuthenticated } = storeToRefs(useAuthStore());
const ui = useUiStore();

// Signed out (here, in another tab, or session expired) while on a protected page.
watch(isAuthenticated, (signedIn) => {
  if (!signedIn) ui.closeSaveModal();
  if (!signedIn && route.meta.requiresAuth) {
    void router.replace({ name: 'login', query: { redirect: route.fullPath } });
  }
});

// "N" opens Save from anywhere, unless the user is typing.
onKeyStroke('n', (e) => {
  const el = e.target as HTMLElement | null;
  const typing = el?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName ?? '');
  if (!isAuthenticated.value || typing || e.metaKey || e.ctrlKey || e.altKey || ui.isSaveModalOpen) return;
  e.preventDefault();
  ui.openSaveModal();
});
</script>

<template>
  <AppHeader />
  <main>
    <RouterView />
  </main>
  <SaveResourceModal v-if="isAuthenticated" />
</template>
