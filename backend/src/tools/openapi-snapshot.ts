import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Writes the API description to docs/api/openapi.json. It needs no database: the app is only built, never started.
process.env.NODE_ENV ??= 'development';
process.env.DATABASE_URL ??= 'postgresql://snapshot:snapshot@localhost:5432/snapshot';
process.env.DATABASE_URL_PLATFORM ??= 'postgresql://snapshot:snapshot@localhost:5432/snapshot';
process.env.JWT_ACCESS_SECRET ??= 'snapshot-only-secret-not-used-for-anything-0123456789';
process.env.ENABLE_API_DOCS = 'true';

const { createApp } = await import('../app');
const { buildOpenApiDocument } = await import('../core/openapi/registry');

createApp(); // registers every module's routes with the API description
const doc = buildOpenApiDocument('/');
const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs/api/openapi.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(doc, null, 2) + '\n');
console.warn(`wrote ${out}: ${Object.keys(doc.paths ?? {}).length} paths`);
process.exit(0);
