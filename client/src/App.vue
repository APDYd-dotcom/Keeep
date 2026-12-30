<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { watch } from 'vue';
import { RouterView, useRoute, useRouter } from 'vue-router';
import AppHeader from '@/components/layout/AppHeader.vue';
import { useAuthStore } from '@/stores/auth';

const route = useRoute();
const router = useRouter();
const { isAuthenticated } = storeToRefs(useAuthStore());

// Signed out (here, in another tab, or session expired) while on a protected page.
watch(isAuthenticated, (signedIn) => {
  if (!signedIn && route.meta.requiresAuth) {
    void router.replace({ name: 'login', query: { redirect: route.fullPath } });
  }
});
</script>

<template>
  <AppHeader />
  <main>
    <RouterView />
  </main>
</template>
