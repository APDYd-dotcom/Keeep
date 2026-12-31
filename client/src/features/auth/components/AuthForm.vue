<script setup lang="ts">
import { useForm } from 'vee-validate';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { z } from 'zod';
import BaseButton from '@/components/ui/BaseButton.vue';
import BaseInput from '@/components/ui/BaseInput.vue';
import { zodSchema } from '@/lib/forms';
import { useAuthStore } from '@/stores/auth';
import { authErrorMessage } from '../auth-errors';

const props = defineProps<{ mode: 'login' | 'signup'; redirect?: string }>();
const emit = defineEmits<{ success: []; confirmEmail: [email: string] }>();

const auth = useAuthStore();
const serverError = ref<string>();

const schema = computed(() =>
  zodSchema(
    z.object({
      email: z.email('Enter a valid email'),
      password:
        props.mode === 'signup'
          ? z.string().min(8, 'At least 8 characters')
          : z.string().min(1, 'Enter your password'),
    }),
  ),
);

const { defineField, handleSubmit, errors, isSubmitting } = useForm({
  validationSchema: schema,
  initialValues: { email: '', password: '' }, // so empty fields get our messages, not "received undefined"
});
const [email, emailAttrs] = defineField('email');
const [password, passwordAttrs] = defineField('password');

const onSubmit = handleSubmit(async (values) => {
  serverError.value = undefined;
  try {
    if (props.mode === 'login') {
      await auth.signInWithPassword(values.email, values.password);
      emit('success');
    } else {
      const needsConfirmation = await auth.signUp(values.email, values.password, props.redirect);
      if (needsConfirmation) {
        emit('confirmEmail', values.email);
      } else {
        emit('success');
      }
    }
  } catch (err) {
    serverError.value = authErrorMessage(err);
  }
});

defineExpose({ setError: (msg: string) => (serverError.value = msg) });
</script>

<template>
  <form class="space-y-4" novalidate @submit="onSubmit">
    <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
      {{ serverError }}
    </p>
    <BaseInput
      v-model="email"
      v-bind="emailAttrs"
      label="Email"
      type="email"
      autocomplete="email"
      placeholder="you@example.com"
      :error="errors.email"
    />
    <BaseInput
      v-model="password"
      v-bind="passwordAttrs"
      label="Password"
      type="password"
      :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
      :error="errors.password"
    />
    <div v-if="mode === 'login'" class="-mt-2 text-right">
      <RouterLink :to="{ name: 'forgot-password' }" class="text-sm text-brand-600 hover:underline">Forgot password?</RouterLink>
    </div>
    <BaseButton type="submit" block :loading="isSubmitting">
      {{ mode === 'login' ? 'Sign in' : 'Create account' }}
    </BaseButton>
  </form>
</template>
