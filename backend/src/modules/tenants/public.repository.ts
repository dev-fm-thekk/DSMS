import { and, asc, eq, isNull } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { plans, tenants, users } from '@/db/tables';

/** Public / pre-school queries. They run on the platform role (nobody is inside a school yet). */

export const listPublicPlans = (tx: Tx) =>
  tx.select().from(plans).where(eq(plans.isPublic, true)).orderBy(asc(plans.sortOrder));

export async function slugExists(tx: Tx, slug: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, slug))
    .limit(1);
  return !!row;
}

export async function findUserByEmail(tx: Tx, email: string) {
  const [row] = await tx
    .select({ id: users.id, phone: users.phone })
    .from(users)
    .where(and(eq(users.email, email), isNull(users.deletedAt)))
    .limit(1);
  return row;
}
