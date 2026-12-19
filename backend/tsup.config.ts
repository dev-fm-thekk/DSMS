import { defineConfig } from 'tsup';

// One self-contained server bundle. @dsms/shared is TypeScript source inside the monorepo, so it is bundled in.
export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  target: 'node24',
  platform: 'node',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  noExternal: ['@dsms/shared'],
});
