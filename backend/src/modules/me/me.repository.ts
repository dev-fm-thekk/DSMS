import { eq } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { tenantProfile, users } from '@/db/tables';

/** Typed queries only. RLS limits `users` to this school's members and `tenant_profile` to this school. */
export async function findUser(tx: Tx, id: string) {
  const [row] = await tx
    .select({ id: users.id, fullName: users.fullName, phone: users.phone, email: users.email })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return row;
}

export async function findProfileBasics(tx: Tx) {
  const [row] = await tx
    .select({
      displayName: tenantProfile.displayName,
      timezone: tenantProfile.timezone,
      brandColour: tenantProfile.brandColour,
    })
    .from(tenantProfile)
    .limit(1);
  return row;
}
