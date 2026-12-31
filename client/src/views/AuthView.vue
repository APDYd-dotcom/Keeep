<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import AuthForm from '@/features/auth/components/AuthForm.vue';
import OAuthButtons from '@/features/auth/components/OAuthButtons.vue';
import { isSupabaseConfigured } from '@/lib/supabase';
import { safeRedirect } from '@/stores/auth';

const props = defineProps<{ mode: 'login' | 'signup' }>();

const route = useRoute();
const router = useRouter();
const redirect = computed(() => safeRedirect(route.query.redirect));
const confirmEmail = ref<string>();
const form = useTemplateRef('form');

const copy = computed(() =>
  props.mode === 'login'
    ? { title: 'Welcome back', alt: 'New to Keeep?', altCta: 'Create an account', altTo: 'signup' }
    : { title: 'Start keeping what you learn', alt: 'Already have an account?', altCta: 'Sign in', altTo: 'login' },
);
</script>

<template>
  <section class="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
    <h1 class="text-center text-2xl font-bold tracking-tight">{{ copy.title }}</h1>

    <p
      v-if="!isSupabaseConfigured"
      class="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200"
    >
      Auth isn't configured: set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in
      <code>client/.env</code>.
    </p>

    <div v-if="confirmEmail" class="mt-8 rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
      <p class="font-medium">Check your inbox</p>
      <p class="mt-2 text-sm text-slate-600">
        We sent a confirmation link to <strong>{{ confirmEmail }}</strong>. Click it to finish signing up.
      </p>
    </div>

    <template v-else>
      <div class="mt-8">
        <OAuthButtons :redirect="redirect" @error="form?.setError($event)" />
      </div>

      <div class="my-6 flex items-center gap-3 text-xs uppercase text-slate-400">
        <span class="h-px flex-1 bg-slate-200" /> or with email <span class="h-px flex-1 bg-slate-200" />
      </div>

      <AuthForm
        ref="form"
        :key="mode"
        :mode="mode"
        :redirect="redirect"
        @success="router.replace(redirect)"
        @confirm-email="confirmEmail = $event"
      />

      <p class="mt-6 text-center text-sm text-slate-600">
        {{ copy.alt }}
        <RouterLink :to="{ name: copy.altTo, query: route.query }" class="font-medium text-brand-600 hover:underline">
          {{ copy.altCta }}
        </RouterLink>
      </p>
    </template>
  </section>
</template>
