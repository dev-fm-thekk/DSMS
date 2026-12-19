import pg from 'pg';

/** Raw connections for tests, one per database role, so we can prove what each role can and cannot do. */
const clients = new Set<pg.Client>();

export async function connectAs(
  role: 'runtime' | 'platform' | 'migrator' | 'admin',
): Promise<pg.Client> {
  const url =
    role === 'runtime'
      ? process.env.DATABASE_URL!
      : role === 'platform'
        ? process.env.DATABASE_URL_PLATFORM!
        : role === 'migrator'
          ? process.env.DATABASE_URL_MIGRATOR!
          : process.env.DATABASE_URL_ADMIN!;
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  clients.add(c);
  return c;
}

export async function closeAll(): Promise<void> {
  await Promise.all([...clients].map((c) => c.end().catch(() => {})));
  clients.clear();
}

/** Run `fn` inside a transaction as the RUNTIME role with a tenant context, then roll back. */
export async function asTenant<T>(
  tenantId: string | null,
  fn: (c: pg.Client) => Promise<T>,
  opts: { commit?: boolean } = {},
): Promise<T> {
  const c = await connectAs('runtime');
  try {
    await c.query('BEGIN');
    if (tenantId) await c.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenantId]);
    const result = await fn(c);
    await c.query(opts.commit ? 'COMMIT' : 'ROLLBACK');
    return result;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    await c.end().catch(() => {});
    clients.delete(c);
  }
}

export async function tenantIds(): Promise<{ firstgear: string; roadstar: string }> {
  const c = await connectAs('platform');
  const { rows } = await c.query<{ id: string; slug: string }>(
    `SELECT id, slug FROM tenants WHERE slug IN ('firstgear','roadstar')`,
  );
  await c.end();
  clients.delete(c);
  const id = (slug: string) => rows.find((r) => r.slug === slug)!.id;
  return { firstgear: id('firstgear'), roadstar: id('roadstar') };
}

/** Expect a promise to fail with a given SQLSTATE (and optionally a HINT). */
export async function expectPgError(
  p: Promise<unknown>,
  code: string,
  hint?: string,
): Promise<pg.DatabaseError> {
  try {
    await p;
  } catch (e) {
    const err = e as pg.DatabaseError;
    if (err.code !== code)
      throw new Error(`expected SQLSTATE ${code}, got ${err.code}: ${err.message}`, { cause: e });
    if (hint && err.hint !== hint)
      throw new Error(`expected HINT ${hint}, got ${err.hint}: ${err.message}`, { cause: e });
    return err;
  }
  throw new Error(`expected SQLSTATE ${code} but the statement succeeded`);
}
