import { sql, type SQL } from 'drizzle-orm';
import type { Tx } from './client';

/** Run a query and return its rows, typed by the caller (used for identity/auth and reporting SQL). */
export async function rows<T extends Record<string, unknown>>(tx: Tx, query: SQL): Promise<T[]> {
  const res = await tx.execute<T>(query);
  return res.rows as unknown as T[];
}

export async function one<T extends Record<string, unknown>>(
  tx: Tx,
  query: SQL,
): Promise<T | undefined> {
  return (await rows<T>(tx, query))[0];
}

export { sql };
