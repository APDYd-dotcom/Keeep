import { defineConfig } from 'prisma/config';

// Prisma 7 no longer reads .env itself. Inside Docker the variables come from
// compose / the runtime; outside it, load server/.env when there is one.
try {
  process.loadEnvFile();
} catch {
  // no .env file: rely on the environment
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Not env('DATABASE_URL'): that throws when the variable is missing, and
  // `prisma generate` runs at image build time without a database.
  datasource: {
    url: process.env.DATABASE_URL ?? '',
    // Only needed to diff the migrations directory (`migrate diff --from-migrations`).
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
