import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    globalSetup: ['./test/setup/global-db.ts'],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    // one database shared by all files: run files one after another so tests can mutate their own tenants safely
    fileParallelism: false,
  },
});
