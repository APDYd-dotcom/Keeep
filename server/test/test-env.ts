// Shared by vitest.config.ts and global-setup.ts.
const base = new URL(process.env.DATABASE_URL ?? 'postgresql://keeep:keeep@localhost:5432/keeep?schema=public');
base.pathname = '/keeep_test';

export const TEST_DATABASE_URL = base.toString();
export const JWKS_PORT = 9990;
export const TEST_SUPABASE_URL = `http://127.0.0.1:${JWKS_PORT}`;
