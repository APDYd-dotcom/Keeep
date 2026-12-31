<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { safeRedirect, useAuthStore } from '@/stores/auth';

// Landing page for OAuth and email-confirmation links. supabase-js exchanges
// the ?code= for a session during init(); we just wait and move on.
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const error = ref<string>();

onMounted(async () => {
  const providerError = route.query.error_description ?? new URLSearchParams(location.hash.slice(1)).get('error_description');
  if (providerError) {
    error.value = String(providerError);
    return;
  }
  await auth.init();
  if (auth.isAuthenticated) {
    await router.replace(safeRedirect(route.query.redirect));
  } else {
    error.value = 'This sign-in link is invalid or has expired.';
  }
});
</script>

<template>
  <section class="mx-auto max-w-sm px-4 py-24 text-center">
    <template v-if="error">
      <p class="font-medium text-red-700">{{ error }}</p>
      <RouterLink to="/login" class="mt-4 inline-block text-brand-600 hover:underline">Back to sign in</RouterLink>
    </template>
    <p v-else class="text-slate-600">Signing you in…</p>
  </section>
</template>
