import type { Provider, Session } from '@supabase/supabase-js';
import { defineStore } from 'pinia';
import { computed, shallowRef } from 'vue';
import { queryClient } from '@/lib/query-client';
import { supabase } from '@/lib/supabase';

/** Only allow same-origin relative redirects (prevents open redirects). */
export function safeRedirect(value: unknown, fallback = '/app'): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}

const callbackUrl = (redirect?: string) =>
  `${window.location.origin}/auth/callback${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`;

export const useAuthStore = defineStore('auth', () => {
  const session = shallowRef<Session | null>(null);
  const isAuthenticated = computed(() => session.value !== null);
  const authUser = computed(() => session.value?.user ?? null);

  let ready: Promise<void> | undefined;

  /** Resolves once the initial session is known (incl. ?code= exchange). Safe to call repeatedly. */
  function init() {
    ready ??= new Promise<void>((resolve) => {
      supabase.auth.onAuthStateChange((event, next) => {
        const previousUserId = session.value?.user.id;
        session.value = next;

        // Never show one user's cached data to another.
        if (event === 'SIGNED_OUT' || (previousUserId && previousUserId !== next?.user.id)) {
          queryClient.clear();
        }
        if (event === 'INITIAL_SESSION') resolve();
      });
    });
    return ready;
  }

  async function signInWithPassword(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  /** Returns true if the user must confirm their email before a session exists. */
  async function signUp(email: string, password: string, redirect?: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callbackUrl(redirect) },
    });
    if (error) throw error;
    return data.session === null;
  }

  async function signInWithOAuth(provider: Extract<Provider, 'github' | 'google'>, redirect?: string) {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: callbackUrl(redirect) } });
    if (error) throw error;
  }

  /**
   * Supabase answers the same for known and unknown emails (no enumeration), so any
   * error here is real: rate limit, network, misconfiguration.
   */
  async function requestPasswordReset(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  }

  /** Requires the recovery session created by the reset link. */
  async function updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return {
    session,
    authUser,
    isAuthenticated,
    init,
    signInWithPassword,
    signUp,
    signInWithOAuth,
    requestPasswordReset,
    updatePassword,
    signOut,
  };
});
