<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { RouterLink } from 'vue-router';
import BaseButton from '@/components/ui/BaseButton.vue';
import { useMe } from '@/composables/useMe';
import SearchBox from '@/features/search/components/SearchBox.vue';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';

const ui = useUiStore();
const auth = useAuthStore();
const { isAuthenticated, authUser } = storeToRefs(auth);
const { data: me } = useMe();
</script>

<template>
  <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
    <div class="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
      <RouterLink
        :to="isAuthenticated ? '/app' : '/'"
        class="text-lg font-bold tracking-tight text-brand-600"
      >
        Keeep
      </RouterLink>

      <SearchBox v-if="isAuthenticated" />

      <nav v-if="isAuthenticated" class="flex shrink-0 items-center gap-2">
        <span class="hidden max-w-48 truncate text-sm text-slate-500 lg:block">{{ authUser?.email }}</span>
        <RouterLink
          v-if="me"
          :to="{ name: 'billing' }"
          class="hidden rounded-lg px-2 py-1 text-sm font-medium sm:block"
          :class="me.plan === 'PRO' ? 'text-slate-600 hover:bg-slate-100' : 'text-brand-600 hover:bg-brand-50'"
        >
          {{ me.plan === 'PRO' ? 'Pro ✨' : 'Upgrade' }}
        </RouterLink>
        <BaseButton variant="ghost" @click="auth.signOut()">Sign out</BaseButton>
        <BaseButton title="Save (N)" @click="ui.openSaveModal()">+ Save</BaseButton>
      </nav>
      <nav v-else class="flex items-center gap-2">
        <RouterLink to="/login" class="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
          Sign in
        </RouterLink>
        <RouterLink
          to="/signup"
          class="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Get started
        </RouterLink>
      </nav>
    </div>
  </header>
</template>
