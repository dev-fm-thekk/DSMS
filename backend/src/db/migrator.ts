import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = resolve(here, 'migrations');

export interface MigrationFile {
  id: string; // '0004_functions'
  sql: string;
  checksum: string;
}

export function readMigrations(dir = MIGRATIONS_DIR): MigrationFile[] {
  return readdirSync(dir)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((f) => {
      const sql = readFileSync(resolve(dir, f), 'utf8');
      return {
        id: f.replace(/\.sql$/, ''),
        sql,
        checksum: createHash('sha256').update(sql).digest('hex'),
      };
    });
}

export interface MigrateResult {
  applied: string[];
  skipped: string[];
}

/**
 * Forward-only SQL migration runner.
 *  - one advisory lock, so two deploys can never migrate at once
 *  - each file runs in its own transaction
 *  - applied files are checksummed: editing a merged migration fails loudly (write a new one instead)
 * Connect as `app_migrator` (it owns every object).
 */
export async function migrate(
  connectionString: string,
  log: (m: string) => void = () => {},
): Promise<MigrateResult> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const result: MigrateResult = { applied: [], skipped: [] };
  try {
    await client.query('SELECT pg_advisory_lock(727274)');
    const enc = (await client.query<{ server_encoding: string }>('SHOW server_encoding')).rows[0]
      ?.server_encoding;
    if (enc !== 'UTF8')
      throw new Error(
        `Database encoding is ${enc}; this project needs UTF8 (create the database with ENCODING 'UTF8').`,
      );
    await client.query(`SET search_path = app, public, extensions`);
    await client.query(`
      CREATE TABLE IF NOT EXISTS app.schema_migrations (
        id         text PRIMARY KEY,
        checksum   text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`);
    const done = new Map<string, string>(
      (
        await client.query<{ id: string; checksum: string }>(
          'SELECT id, checksum FROM app.schema_migrations',
        )
      ).rows.map((r) => [r.id, r.checksum]),
    );
    for (const m of readMigrations()) {
      const prior = done.get(m.id);
      if (prior) {
        if (prior !== m.checksum) {
          throw new Error(
            `Migration ${m.id} was modified after it was applied. Write a new migration instead.`,
          );
        }
        result.skipped.push(m.id);
        continue;
      }
      log(`applying ${m.id}`);
      try {
        await client.query('BEGIN');
        await client.query(m.sql);
        await client.query('INSERT INTO app.schema_migrations (id, checksum) VALUES ($1, $2)', [
          m.id,
          m.checksum,
        ]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`Migration ${m.id} failed: ${(err as Error).message}`, { cause: err });
      }
      result.applied.push(m.id);
    }
    return result;
  } finally {
    await client.query('SELECT pg_advisory_unlock(727274)').catch(() => {});
    await client.end();
  }
}
