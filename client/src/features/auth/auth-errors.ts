import type { AuthError } from '@supabase/supabase-js';

/** Turns Supabase auth errors into friendly copy. Falls back to the raw message. */
export function authErrorMessage(err: unknown): string {
  const e = err as Partial<AuthError> | undefined;
  switch (e?.code) {
    case 'invalid_credentials':
      return 'Wrong email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email first. Check your inbox.';
    case 'user_already_exists':
      return 'An account with this email already exists. Try signing in.';
    case 'same_password':
      return 'Choose a password different from your current one.';
    case 'weak_password':
      return 'That password is too weak. Try a longer one.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.';
  }
  if (e?.name === 'AuthRetryableFetchError' || e?.message === 'Failed to fetch') {
    return "Can't reach the sign-in service. Check your connection and try again.";
  }
  return e?.message ?? 'Something went wrong. Please try again.';
}
