import pg from 'pg';

export interface BootstrapOptions {
  /** Superuser-ish connection (Supabase: the `postgres` role). Used ONLY here, never by the app. */
  adminUrl: string;
  migratorPassword: string;
  runtimePassword: string;
  platformPassword: string;
  log?: (m: string) => void;
}

export interface BootstrapResult {
  platformHasBypassRls: boolean;
}

/**
 * Idempotent one-time setup, run by a database admin:
 *   - extensions (citext, btree_gist, pg_trgm)
 *   - schema `app` owned by app_migrator
 *   - 3 login roles: app_migrator (owns objects, runs migrations), app_runtime (RLS enforced),
 *     app_platform (BYPASSRLS, for platform code only)
 *   - default privileges so objects created by migrations are usable by the right roles
 *
 * On managed Postgres where BYPASSRLS can't be granted (not a real superuser), app_platform becomes a
 * member of app_migrator instead (the table owner bypasses RLS because tables don't use FORCE).
 */
export async function bootstrap(opts: BootstrapOptions): Promise<BootstrapResult> {
  const log = opts.log ?? (() => {});
  const c = new pg.Client({ connectionString: opts.adminUrl });
  await c.connect();
  try {
    const q = (text: string, values?: unknown[]) => c.query(text, values);

    // Roles. Idempotent: a new role is created with its attributes; an existing role only gets its password
    // re-applied (so re-running rotates passwords). Attributes are NOT re-sent for existing roles: PostgreSQL lets only
    // a true superuser mention SUPERUSER/BYPASSRLS in ALTER ROLE, and managed hosts (Supabase) don't give you one.
    const roleRow = async (name: string) =>
      (await q('SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = $1', [name]))
        .rows[0] as { rolsuper: boolean; rolbypassrls: boolean } | undefined;
    const literal = async (v: string) =>
      (await q('SELECT quote_literal($1) AS v', [v])).rows[0].v as string;
    const upsertRole = async (name: string, password: string, attrs: string) => {
      const pw = await literal(password);
      if (await roleRow(name)) await q(`ALTER ROLE ${name} PASSWORD ${pw}`);
      else await q(`CREATE ROLE ${name} LOGIN PASSWORD ${pw} ${attrs}`);
    };
    await upsertRole(
      'app_migrator',
      opts.migratorPassword,
      'NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS',
    );
    await upsertRole(
      'app_runtime',
      opts.runtimePassword,
      'NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS',
    );

    // app_platform: BYPASSRLS where the host allows it, otherwise it inherits the table owner (app_migrator).
    if (!(await roleRow('app_platform'))) {
      const pw = await literal(opts.platformPassword);
      try {
        await q(
          `CREATE ROLE app_platform LOGIN PASSWORD ${pw} NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS`,
        );
      } catch (err) {
        log(
          `BYPASSRLS not available here (${(err as Error).message}); app_platform will inherit app_migrator instead`,
        );
        await q(
          `CREATE ROLE app_platform LOGIN PASSWORD ${pw} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`,
        );
      }
    } else {
      await q(`ALTER ROLE app_platform PASSWORD ${await literal(opts.platformPassword)}`);
    }
    const platformHasBypassRls = (await roleRow('app_platform'))!.rolbypassrls;
    if (!platformHasBypassRls) await q('GRANT app_migrator TO app_platform');

    // The runtime and migrator roles must never be able to skip RLS, whoever created them.
    for (const name of ['app_migrator', 'app_runtime']) {
      const r = (await roleRow(name))!;
      if (r.rolsuper || r.rolbypassrls) {
        throw new Error(
          `Role ${name} already exists with SUPERUSER/BYPASSRLS. Drop it (DROP ROLE ${name}) and re-run, or fix its attributes as a superuser.`,
        );
      }
    }

    // Let the admin act as app_migrator (needed to create objects owned by it on managed Postgres)
    await q('GRANT app_migrator TO CURRENT_USER').catch((err) =>
      log(`note: could not GRANT app_migrator to the admin role (${(err as Error).message})`),
    );

    // Extensions live where the platform keeps them (Supabase uses `extensions`, plain Postgres `public`).
    const hasExtensionsSchema = (await q(`SELECT 1 FROM pg_namespace WHERE nspname = 'extensions'`))
      .rowCount;
    const extSchema = hasExtensionsSchema ? 'extensions' : 'public';
    for (const ext of ['citext', 'btree_gist', 'pg_trgm']) {
      await q(`CREATE EXTENSION IF NOT EXISTS ${ext} SCHEMA ${extSchema}`);
    }
    await q(`GRANT USAGE ON SCHEMA ${extSchema} TO app_migrator, app_runtime, app_platform`);

    // Schema + privileges
    await q('CREATE SCHEMA IF NOT EXISTS app AUTHORIZATION app_migrator');
    const db = (await q('SELECT current_database() AS d')).rows[0].d as string;
    await q(`GRANT CONNECT ON DATABASE "${db}" TO app_migrator, app_runtime, app_platform`);
    await q('GRANT USAGE ON SCHEMA app TO app_runtime, app_platform');
    await q('REVOKE ALL ON SCHEMA app FROM PUBLIC');
    await q('GRANT USAGE ON SCHEMA app TO app_runtime, app_platform');

    // Objects created later by app_migrator are usable by the other two roles; 0008_security.sql narrows them.
    await q(`ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA app
             GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_runtime, app_platform`);
    await q(`ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA app
             GRANT USAGE, SELECT ON SEQUENCES TO app_runtime, app_platform`);
    await q(`ALTER DEFAULT PRIVILEGES FOR ROLE app_migrator IN SCHEMA app
             GRANT EXECUTE ON FUNCTIONS TO app_runtime, app_platform`);

    // Role defaults: schema search path and safety timeouts
    const searchPath = `app, public, ${extSchema === 'public' ? 'public' : 'extensions'}`;
    for (const role of ['app_migrator', 'app_runtime', 'app_platform']) {
      await q(`ALTER ROLE ${role} SET search_path = ${searchPath}`);
    }
    await q(`ALTER ROLE app_runtime  SET statement_timeout = '15s'`);
    await q(`ALTER ROLE app_runtime  SET idle_in_transaction_session_timeout = '30s'`);
    await q(`ALTER ROLE app_platform SET statement_timeout = '60s'`);
    await q(`ALTER ROLE app_platform SET idle_in_transaction_session_timeout = '60s'`);

    log('bootstrap complete');
    return { platformHasBypassRls };
  } finally {
    await c.end();
  }
}

/** Build role connection strings from an admin URL (dev/test convenience). */
export function roleUrl(adminUrl: string, role: string, password: string): string {
  const u = new URL(adminUrl);
  u.username = role;
  u.password = password; // the URL setter percent-encodes
  return u.toString();
}
