import { defineConfig } from 'drizzle-kit';

// Used ONLY for `drizzle-kit pull` (introspection). Migrations are hand-reviewed SQL in src/db/migrations.
export default defineConfig({
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL_MIGRATOR ?? '' },
  schemaFilter: ['app'],
  out: './src/db/.drizzle-pull',
  introspect: { casing: 'camel' },
});
