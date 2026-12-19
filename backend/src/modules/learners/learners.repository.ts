import {
  and,
  asc,
  desc,
  eq,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Tx } from '@/db/client';
import {
  auditLogs,
  enrollments,
  guardians,
  invoices,
  learnerAddresses,
  learnerGuardians,
  learners,
  lessons,
  users,
} from '@/db/tables';
import { createdAtText, cursorCondition, type Cursor } from '@/core/http/pagination';
import type { Actor } from '@/core/http/tenant-tx';

export type LearnerRow = typeof learners.$inferSelect;
export type LearnerInsert = typeof learners.$inferInsert;
export type AddressRow = typeof learnerAddresses.$inferSelect;
export type AddressInsert = typeof learnerAddresses.$inferInsert;
export type GuardianRow = typeof guardians.$inferSelect;

const notDeleted = isNull(learners.deletedAt);

/**
 * Who may see which learners. `any` = everyone in the school; `own` = the learner's own record;
 * `linked` = learners whose guardian is this person (and may view progress).
 * An instructor's `own` also covers the learners they teach: anyone who has (or had) a lesson with them.
 */
export function accessCondition(actor: Actor): SQL | undefined {
  if (actor.scope === 'any') return undefined;
  const mine = eq(learners.userId, actor.userId);
  const linked = sql`exists (
    select 1 from ${learnerGuardians}
    join ${guardians} on ${guardians.id} = ${learnerGuardians.guardianId} and ${guardians.tenantId} = ${learnerGuardians.tenantId}
    where ${learnerGuardians.learnerId} = ${learners.id} and ${learnerGuardians.tenantId} = ${actor.tenantId}
      and ${guardians.userId} = ${actor.userId} and ${learnerGuardians.canViewProgress} and ${guardians.deletedAt} is null
  )`;
  if (actor.scope === 'own') {
    if (!actor.roles.includes('instructor')) return mine;
    const taught = sql`exists (
      select 1 from ${lessons}
      join instructors i on i.id = ${lessons.instructorId} and i.tenant_id = ${lessons.tenantId}
      where ${lessons.learnerId} = ${learners.id} and ${lessons.tenantId} = ${actor.tenantId} and i.user_id = ${actor.userId}
    )`;
    return or(mine, taught)!;
  }
  if (actor.scope === 'linked') return linked;
  return sql`false`; // no scope: nothing
}

/** Everything this person is, or is the guardian of with progress access (for the learner / parent app). Same rule as accessCondition. */
export function myLearnersCondition(actor: Actor): SQL {
  const linked = sql`exists (
    select 1 from ${learnerGuardians}
    join ${guardians} on ${guardians.id} = ${learnerGuardians.guardianId} and ${guardians.tenantId} = ${learnerGuardians.tenantId}
    where ${learnerGuardians.learnerId} = ${learners.id} and ${learnerGuardians.tenantId} = ${actor.tenantId}
      and ${guardians.userId} = ${actor.userId} and ${learnerGuardians.canViewProgress} and ${guardians.deletedAt} is null
  )`;
  return or(eq(learners.userId, actor.userId), linked)!;
}

export async function findById(tx: Tx, tenantId: string, id: string, access?: SQL) {
  const [row] = await tx
    .select()
    .from(learners)
    .where(and(eq(learners.tenantId, tenantId), eq(learners.id, id), notDeleted, access))
    .limit(1);
  return row;
}

export function listPage(
  tx: Tx,
  tenantId: string,
  o: {
    status?: LearnerRow['status'];
    cursor: Cursor | undefined;
    limit: number;
    access?: SQL;
    extra?: SQL;
  },
) {
  return tx
    .select({ ...getTableColumns(learners), ts: createdAtText(learners.createdAt) })
    .from(learners)
    .where(
      and(
        eq(learners.tenantId, tenantId),
        notDeleted,
        o.status ? eq(learners.status, o.status) : undefined,
        o.access,
        o.extra,
        cursorCondition(learners.createdAt, learners.id, o.cursor),
      ),
    )
    .orderBy(desc(learners.createdAt), desc(learners.id))
    .limit(o.limit + 1);
}

/** Fuzzy search: name (trigram similarity + substring), phone digits, learner code. Best matches first. */
export function search(
  tx: Tx,
  tenantId: string,
  q: string,
  o: { status?: LearnerRow['status']; limit: number; access?: SQL },
) {
  const escaped = q.replace(/[\\%_]/g, '\\$&'); // LIKE wildcards in the user's text are literal
  const digits = q.replace(/\D/g, '');
  const phoneLike = digits.length >= 3 ? `%${digits}%` : null;
  const matches = or(
    sql`similarity(${learners.fullName}, ${q}) > 0.2`,
    ilike(learners.fullName, `%${escaped}%`),
    ilike(learners.code, `${escaped}%`),
    phoneLike ? sql`${learners.phone} like ${phoneLike}` : undefined,
  );
  const score = sql<number>`greatest(
    similarity(${learners.fullName}, ${q}),
    case when ${learners.code} ilike ${escaped} then 1.0 else 0 end,
    case when ${learners.fullName} ilike ${escaped + '%'} then 0.85 else 0 end,
    case when ${phoneLike ? sql`${learners.phone} like ${phoneLike}` : sql`false`} then 0.9 else 0 end
  )`;
  return tx
    .select({ ...getTableColumns(learners), ts: createdAtText(learners.createdAt) })
    .from(learners)
    .where(
      and(
        eq(learners.tenantId, tenantId),
        notDeleted,
        o.status ? eq(learners.status, o.status) : undefined,
        o.access,
        matches,
      ),
    )
    .orderBy(desc(score), asc(learners.fullName))
    .limit(o.limit);
}

export async function insert(tx: Tx, row: LearnerInsert) {
  const [created] = await tx.insert(learners).values(row).returning();
  return created!;
}

export async function update(tx: Tx, tenantId: string, id: string, patch: Partial<LearnerInsert>) {
  const [row] = await tx
    .update(learners)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(learners.tenantId, tenantId), eq(learners.id, id)))
    .returning();
  return row;
}

/** Soft delete only; real history (enrollments, lessons, invoices) is never removed. */
export async function hasHistory(tx: Tx, tenantId: string, learnerId: string): Promise<boolean> {
  const rows = await tx.execute<{ found: boolean }>(sql`
    select (
      exists (select 1 from ${enrollments} where ${enrollments.tenantId} = ${tenantId} and ${enrollments.learnerId} = ${learnerId})
      or exists (select 1 from ${lessons} where ${lessons.tenantId} = ${tenantId} and ${lessons.learnerId} = ${learnerId})
      or exists (select 1 from ${invoices} where ${invoices.tenantId} = ${tenantId} and ${invoices.learnerId} = ${learnerId})
    ) as found`);
  return rows.rows[0]?.found === true;
}

export function findPhoneDuplicates(tx: Tx, tenantId: string, phone: string, excludeId?: string) {
  return tx
    .select({
      id: learners.id,
      code: learners.code,
      fullName: learners.fullName,
      status: learners.status,
    })
    .from(learners)
    .where(
      and(
        eq(learners.tenantId, tenantId),
        eq(learners.phone, phone),
        notDeleted,
        excludeId ? ne(learners.id, excludeId) : undefined,
      ),
    )
    .orderBy(desc(learners.createdAt))
    .limit(5);
}

// ── addresses ───────────────────────────────────────────────────────────────
export const addressesFor = (tx: Tx, tenantId: string, learnerIds: string[]) =>
  learnerIds.length === 0
    ? Promise.resolve([] as AddressRow[])
    : tx
        .select()
        .from(learnerAddresses)
        .where(
          and(
            eq(learnerAddresses.tenantId, tenantId),
            inArray(learnerAddresses.learnerId, learnerIds),
          ),
        )
        .orderBy(desc(learnerAddresses.isDefaultPickup), asc(learnerAddresses.createdAt));

export async function findAddress(tx: Tx, tenantId: string, learnerId: string, addressId: string) {
  const [row] = await tx
    .select()
    .from(learnerAddresses)
    .where(
      and(
        eq(learnerAddresses.tenantId, tenantId),
        eq(learnerAddresses.learnerId, learnerId),
        eq(learnerAddresses.id, addressId),
      ),
    )
    .limit(1);
  return row;
}

export async function insertAddress(tx: Tx, row: AddressInsert) {
  const [created] = await tx.insert(learnerAddresses).values(row).returning();
  return created!;
}

export async function updateAddress(
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<AddressInsert>,
) {
  const [row] = await tx
    .update(learnerAddresses)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(learnerAddresses.tenantId, tenantId), eq(learnerAddresses.id, id)))
    .returning();
  return row;
}

export const deleteAddress = (tx: Tx, tenantId: string, id: string) =>
  tx
    .delete(learnerAddresses)
    .where(and(eq(learnerAddresses.tenantId, tenantId), eq(learnerAddresses.id, id)));

/** A learner has at most one default pickup address (partial unique index): clear it before setting another. */
export const clearDefaultPickup = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .update(learnerAddresses)
    .set({ isDefaultPickup: false, updatedAt: new Date() })
    .where(
      and(
        eq(learnerAddresses.tenantId, tenantId),
        eq(learnerAddresses.learnerId, learnerId),
        eq(learnerAddresses.isDefaultPickup, true),
      ),
    );

export async function countAddresses(tx: Tx, tenantId: string, learnerId: string): Promise<number> {
  const rows = await tx
    .select({ id: learnerAddresses.id })
    .from(learnerAddresses)
    .where(and(eq(learnerAddresses.tenantId, tenantId), eq(learnerAddresses.learnerId, learnerId)));
  return rows.length;
}

// ── guardians ───────────────────────────────────────────────────────────────
export async function findGuardianByPhone(tx: Tx, tenantId: string, phone: string) {
  const [row] = await tx
    .select()
    .from(guardians)
    .where(
      and(
        eq(guardians.tenantId, tenantId),
        eq(guardians.phone, phone),
        isNull(guardians.deletedAt),
      ),
    )
    .limit(1);
  return row;
}

export async function findGuardianById(tx: Tx, tenantId: string, id: string) {
  const [row] = await tx
    .select()
    .from(guardians)
    .where(and(eq(guardians.tenantId, tenantId), eq(guardians.id, id), isNull(guardians.deletedAt)))
    .limit(1);
  return row;
}

export async function insertGuardian(tx: Tx, row: typeof guardians.$inferInsert) {
  const [created] = await tx.insert(guardians).values(row).returning();
  return created!;
}

export const setGuardianUser = (tx: Tx, tenantId: string, guardianId: string, userId: string) =>
  tx
    .update(guardians)
    .set({ userId, updatedAt: new Date() })
    .where(and(eq(guardians.tenantId, tenantId), eq(guardians.id, guardianId)));

export const linksFor = (tx: Tx, tenantId: string, learnerIds: string[]) =>
  learnerIds.length === 0
    ? Promise.resolve([])
    : tx
        .select({
          learnerId: learnerGuardians.learnerId,
          guardianId: guardians.id,
          fullName: guardians.fullName,
          phone: guardians.phone,
          email: guardians.email,
          userId: guardians.userId,
          relationship: learnerGuardians.relationship,
          isPrimaryContact: learnerGuardians.isPrimaryContact,
          isPayer: learnerGuardians.isPayer,
          canViewProgress: learnerGuardians.canViewProgress,
        })
        .from(learnerGuardians)
        .innerJoin(
          guardians,
          and(
            eq(guardians.id, learnerGuardians.guardianId),
            eq(guardians.tenantId, learnerGuardians.tenantId),
          ),
        )
        .where(
          and(
            eq(learnerGuardians.tenantId, tenantId),
            inArray(learnerGuardians.learnerId, learnerIds),
            isNull(guardians.deletedAt),
          ),
        )
        .orderBy(desc(learnerGuardians.isPrimaryContact), asc(guardians.fullName));

export async function findLink(tx: Tx, tenantId: string, learnerId: string, guardianId: string) {
  const [row] = await tx
    .select()
    .from(learnerGuardians)
    .where(
      and(
        eq(learnerGuardians.tenantId, tenantId),
        eq(learnerGuardians.learnerId, learnerId),
        eq(learnerGuardians.guardianId, guardianId),
      ),
    )
    .limit(1);
  return row;
}

export const insertLink = (tx: Tx, row: typeof learnerGuardians.$inferInsert) =>
  tx.insert(learnerGuardians).values(row);

export const updateLink = (
  tx: Tx,
  tenantId: string,
  learnerId: string,
  guardianId: string,
  patch: Partial<typeof learnerGuardians.$inferInsert>,
) =>
  tx
    .update(learnerGuardians)
    .set(patch)
    .where(
      and(
        eq(learnerGuardians.tenantId, tenantId),
        eq(learnerGuardians.learnerId, learnerId),
        eq(learnerGuardians.guardianId, guardianId),
      ),
    );

export const deleteLink = (tx: Tx, tenantId: string, learnerId: string, guardianId: string) =>
  tx
    .delete(learnerGuardians)
    .where(
      and(
        eq(learnerGuardians.tenantId, tenantId),
        eq(learnerGuardians.learnerId, learnerId),
        eq(learnerGuardians.guardianId, guardianId),
      ),
    );

/** Only one primary contact per learner. */
export const clearPrimaryContact = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .update(learnerGuardians)
    .set({ isPrimaryContact: false })
    .where(
      and(
        eq(learnerGuardians.tenantId, tenantId),
        eq(learnerGuardians.learnerId, learnerId),
        eq(learnerGuardians.isPrimaryContact, true),
      ),
    );

// ── timeline ────────────────────────────────────────────────────────────────
export const auditEventsFor = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select({
      at: auditLogs.createdAt,
      action: auditLogs.action,
      changes: auditLogs.changes,
      actorId: users.id,
      actorName: users.fullName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(
        eq(auditLogs.tenantId, tenantId),
        eq(auditLogs.entityType, 'learner'),
        eq(auditLogs.entityId, learnerId),
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);

/** Does another learner of this school who shares this phone already have a login? (siblings share a parent's number) */
export async function hasLoginOnPhone(
  tx: Tx,
  tenantId: string,
  phone: string,
  excludeId: string,
): Promise<boolean> {
  const [row] = await tx
    .select({ id: learners.id })
    .from(learners)
    .where(
      and(
        eq(learners.tenantId, tenantId),
        eq(learners.phone, phone),
        ne(learners.id, excludeId),
        sql`${learners.userId} is not null`,
        notDeleted,
      ),
    )
    .limit(1);
  return !!row;
}
