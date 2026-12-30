<script setup lang="ts">
import { useForm } from 'vee-validate';
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import { z } from 'zod';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import { authErrorMessage } from '@/features/auth/auth-errors';
import { zodSchema } from '@/lib/forms';
import { useAuthStore } from '@/stores/auth';

const auth = useAuthStore();
const sentTo = ref<string>();
const serverError = ref<string>();

const { defineField, handleSubmit, errors, isSubmitting } = useForm({
  validationSchema: zodSchema(z.object({ email: z.email('Enter a valid email') })),
  initialValues: { email: '' },
});
const [email, emailAttrs] = defineField('email');

const onSubmit = handleSubmit(async ({ email }) => {
  serverError.value = undefined;
  try {
    await auth.requestPasswordReset(email);
    sentTo.value = email;
  } catch (err) {
    serverError.value = authErrorMessage(err);
  }
});
</script>

<template>
  <section class="mx-auto w-full max-w-sm px-4 py-12 sm:py-20">
    <h1 class="text-center text-2xl font-bold tracking-tight">Reset your password</h1>

    <div v-if="sentTo" class="mt-8 rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200" role="status">
      <p class="font-medium">Check your inbox</p>
      <p class="mt-2 text-sm text-slate-600">
        If an account exists for <strong>{{ sentTo }}</strong>, we sent a link to choose a new password.
      </p>
    </div>

    <form v-else class="mt-8 space-y-4" novalidate @submit="onSubmit">
      <p class="text-center text-sm text-slate-600">Enter your email and we’ll send you a reset link.</p>
      <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{{ serverError }}</p>
      <BaseInput
        v-model="email"
        v-bind="emailAttrs"
        label="Email"
        type="email"
        autocomplete="email"
        autofocus
        :error="errors.email"
      />
      <BaseButton type="submit" block :loading="isSubmitting">Send reset link</BaseButton>
    </form>

    <p class="mt-6 text-center text-sm">
      <RouterLink :to="{ name: 'login' }" class="font-medium text-brand-600 hover:underline">Back to sign in</RouterLink>
    </p>
  </section>
</template>
