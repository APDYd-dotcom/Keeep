import { createClient } from '@supabase/supabase-js';

const rawUrl: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// A malformed URL would make createClient throw and blank the whole app.
const isHttpUrl = (value: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol) && !value.includes('://', value.indexOf('://') + 3);
  } catch {
    return false;
  }
};
const url = rawUrl && isHttpUrl(rawUrl) ? rawUrl : undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

if (rawUrl && !url) {
  console.warn('[keeep] VITE_SUPABASE_URL is not a valid URL (expected https://<ref>.supabase.co): auth is disabled.');
} else if (!isSupabaseConfigured) {
  console.warn('[keeep] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing: auth is disabled. See client/.env.example');
}

// Placeholder values keep the app booting without config; auth calls just fail.
export const supabase = createClient(url || 'http://localhost:54321', anonKey || 'missing-anon-key', {
  auth: {
    flowType: 'pkce', // OAuth + email links return ?code=, exchanged on load
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
