<script setup lang="ts">
import { useForm } from 'vee-validate';
import { onMounted, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { z } from 'zod';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { zodSchema } from '@/lib/forms';
import { useAuthStore } from '@/stores/auth';

// Landing page of the reset email. supabase-js exchanges the ?code= for a
// recovery session during init(); without one the link is invalid or used.
const auth = useAuthStore();
const router = useRouter();
const state = ref<'checking' | 'ready' | 'invalid' | 'done'>('checking');
const serverError = ref<string>();

onMounted(async () => {
  await auth.init();
  state.value = auth.isAuthenticated ? 'ready' : 'invalid';
});

const { defineField, handleSubmit, errors, isSubmitting } = useForm({
  validationSchema: zodSchema(
    z
      .object({
        password: z.string().min(8, 'At least 8 characters'),
        confirm: z.string(),
      })
      .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords don’t match' }),
  ),
  initialValues: { password: '', confirm: '' },
});
const [password, passwordAttrs] = defineField('password');
const [confirm, confirmAttrs] = defineField('confirm');

const onSubmit = handleSubmit(async ({ password }) => {
  serverError.value = undefined;
  try {
    await auth.updatePassword(password);
    state.value = 'done';
    setTimeout(() => void router.replace('/app'), 1200);
  } catch (err) {
    serverError.value = authErrorMessage(err);
  }
});
</script>

<template>
  <section class="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
    <h1 class="text-center text-2xl font-bold tracking-tight">Choose a new password</h1>

    <p v-if="state === 'checking'" class="mt-8 text-center text-slate-500">Checking your link…</p>

    <div v-else-if="state === 'invalid'" class="mt-8 text-center">
      <p class="font-medium text-red-700">This reset link is invalid or has expired.</p>
      <RouterLink :to="{ name: 'forgot-password' }" class="mt-4 inline-block text-brand-600 hover:underline">
        Send a new link
      </RouterLink>
    </div>

    <p v-else-if="state === 'done'" class="mt-8 text-center font-medium text-emerald-700" role="status">
      Password updated. Taking you to your library…
    </p>

    <form v-else class="mt-8 space-y-4" novalidate @submit="onSubmit">
      <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ serverError }}</p>
      <BaseInput
        v-model="password"
        v-bind="passwordAttrs"
        label="New password"
        type="password"
        autocomplete="new-password"
        autofocus
        :error="errors.password"
      />
      <BaseInput
        v-model="confirm"
        v-bind="confirmAttrs"
        label="Confirm new password"
        type="password"
        autocomplete="new-password"
        :error="errors.confirm"
      />
      <BaseButton type="submit" block :loading="isSubmitting">Update password</BaseButton>
    </form>
  </section>
</template>
