import pg from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import * as schema from './schema.generated';
import { env } from '@/config/env';

// bigint (int8) → JS number. Money is integer paise and stays far below 2^53.
pg.types.setTypeParser(20, (v) => Number(v));

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export { schema };

interface Handle {
  pool: pg.Pool;
  db: Db;
}

function makeHandle(connectionString: string, max: number, applicationName: string): Handle {
  const pool = new pg.Pool({ connectionString, max, application_name: applicationName });
  pool.on('error', (err) => {
    // idle client errors must not crash the process
    console.error(`[pg:${applicationName}] idle client error`, err.message);
  });
  return { pool, db: drizzle(pool, { schema }) };
}

let runtime: Handle | undefined;
let platform: Handle | undefined;

function runtimeHandle(): Handle {
  runtime ??= makeHandle(env().DATABASE_URL, env().DB_POOL_MAX, 'dsms-runtime');
  return runtime;
}
function platformHandle(): Handle {
  platform ??= makeHandle(
    env().DATABASE_URL_PLATFORM,
    Math.max(2, Math.floor(env().DB_POOL_MAX / 2)),
    'dsms-platform',
  );
  return platform;
}

export function runtimePool(): pg.Pool {
  return runtimeHandle().pool;
}

/**
 * THE way to touch tenant data. Opens a transaction on the RLS-enforced `app_runtime` role and sets
 * `app.tenant_id` (transaction-local, so it is safe with poolers). Without it every query returns zero rows.
 */
export async function withTenant<T>(
  tenantId: string,
  fn: (tx: Tx) => Promise<T>,
  opts: { userId?: string } = {},
): Promise<T> {
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) throw new Error('withTenant: tenantId must be a uuid');
  return runtimeHandle().db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
    if (opts.userId) await tx.execute(sql`select set_config('app.user_id', ${opts.userId}, true)`);
    return fn(tx);
  });
}

/**
 * Platform access (BYPASSRLS). Importable ONLY from the places listed in eslint.config.js:
 * auth, tenants (provisioning), platform admin, core/tenancy (slug resolver), jobs fan-out.
 */
export async function withPlatform<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return platformHandle().db.transaction(fn);
}

/** Read-only convenience for the platform role outside a transaction. */
export function platformDb(): Db {
  return platformHandle().db;
}

/**
 * Refuse to run with a database role that could silently bypass tenant isolation.
 * Called at startup. The runtime role must not be superuser, BYPASSRLS or an owner of tenant tables.
 */
export async function assertRuntimeRoleIsSafe(pool: pg.Pool = runtimePool()): Promise<void> {
  const { rows } = await pool.query<{
    rolsuper: boolean;
    rolbypassrls: boolean;
    owns_tables: boolean;
    who: string;
  }>(`
    SELECT r.rolsuper, r.rolbypassrls, current_user AS who,
           EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                   WHERE n.nspname = 'app' AND c.relkind = 'r' AND c.relowner = r.oid) AS owns_tables
    FROM pg_roles r WHERE r.rolname = current_user`);
  const r = rows[0];
  if (!r) throw new Error('could not inspect the database role');
  if (r.rolsuper || r.rolbypassrls || r.owns_tables) {
    throw new Error(
      `Refusing to start: database role "${r.who}" can bypass row-level security ` +
        `(superuser=${r.rolsuper}, bypassrls=${r.rolbypassrls}, owns_tables=${r.owns_tables}). ` +
        `DATABASE_URL must use the app_runtime role.`,
    );
  }
}

export async function closeDb(): Promise<void> {
  const handles = [runtime, platform];
  runtime = undefined;
  platform = undefined;
  await Promise.all(handles.map((h) => h?.pool.end()));
}
