<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '@/components/ui/BaseButton.vue';
import { useAuthStore } from '@/stores/auth';
import { authErrorMessage } from '../auth-errors';

const props = defineProps<{ redirect?: string }>();
const emit = defineEmits<{ error: [message: string] }>();

const auth = useAuthStore();
const pending = ref<'github' | 'google' | null>(null);

async function go(provider: 'github' | 'google') {
  pending.value = provider;
  try {
    await auth.signInWithOAuth(provider, props.redirect); // navigates away on success
  } catch (err) {
    emit('error', authErrorMessage(err));
    pending.value = null;
  }
}
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <BaseButton variant="secondary" :loading="pending === 'github'" :disabled="!!pending" @click="go('github')">
      GitHub
    </BaseButton>
    <BaseButton variant="secondary" :loading="pending === 'google'" :disabled="!!pending" @click="go('google')">
      Google
    </BaseButton>
  </div>
</template>
