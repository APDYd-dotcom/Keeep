import { execSync } from 'node:child_process';
import http from 'node:http';
import { testPublicJwk } from './keys';
import { JWKS_PORT, TEST_DATABASE_URL } from './test-env';

/** Resets the dedicated test database and serves a fake Supabase JWKS. */
export default async function setup() {
  const dbName = new URL(TEST_DATABASE_URL).pathname.slice(1);
  if (!dbName.endsWith('_test')) throw new Error(`Refusing to reset "${dbName}": test DB name must end with _test`);

  execSync('npx prisma migrate reset --force --skip-generate --skip-seed', {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });

  const jwks = http.createServer((_req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ keys: [testPublicJwk] }));
  });
  await new Promise<void>((resolve) => jwks.listen(JWKS_PORT, '127.0.0.1', resolve));

  return () => new Promise<void>((resolve) => jwks.close(() => resolve()));
}
