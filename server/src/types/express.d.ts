import type { SupabaseClaims } from '../lib/supabase-jwt.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. Present on every protected route. */
      auth?: { userId: string; email?: string; claims: SupabaseClaims };
    }
  }
}

export {};
