import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

if (!isSupabaseConfigured) {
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
