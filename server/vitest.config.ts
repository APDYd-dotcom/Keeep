import { defineConfig } from 'vitest/config';
import { TEST_DATABASE_URL, TEST_SUPABASE_URL } from './test/test-env';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globalSetup: ['./test/global-setup.ts'],
    fileParallelism: false, // one shared test database
    testTimeout: 20_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      SUPABASE_URL: TEST_SUPABASE_URL,
      SUPABASE_JWT_SECRET: '',
      CLIENT_URL: 'http://localhost:5173',
    },
  },
});
