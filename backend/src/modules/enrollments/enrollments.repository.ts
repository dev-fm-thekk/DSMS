import { and, asc, desc, eq, getTableColumns, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import {
  accessTokens,
  courses,
  enrollmentAgreements,
  enrollmentEntitlements,
  enrollmentInstallments,
  enrollments,
  learners,
} from '@/db/tables';
import { createdAtText, cursorCondition, type Cursor } from '@/core/http/pagination';

export type EnrollmentRow = typeof enrollments.$inferSelect;
export type EnrollmentInsert = typeof enrollments.$inferInsert;
export type EntitlementRow = typeof enrollmentEntitlements.$inferSelect;
export type InstallmentRow = typeof enrollmentInstallments.$inferSelect;
export type InstallmentInsert = typeof enrollmentInstallments.$inferInsert;
export type AgreementRow = typeof enrollmentAgreements.$inferSelect;

/** Statuses that block a second enrollment in the same course (matches the partial unique index). */
export const OPEN_STATUSES: EnrollmentRow['status'][] = ['draft', 'active', 'on_hold'];

export async function findById(tx: Tx, tenantId: string, id: string, access?: SQL) {
  const [row] = await tx
    .select(getTableColumns(enrollments))
    .from(enrollments)
    // joined to learners so the caller's visibility rule (own / linked) applies to the enrollment too
    .innerJoin(
      learners,
      and(eq(learners.id, enrollments.learnerId), eq(learners.tenantId, enrollments.tenantId)),
    )
    .where(
      and(
        eq(enrollments.tenantId, tenantId),
        eq(enrollments.id, id),
        isNull(learners.deletedAt),
        access,
      ),
    )
    .limit(1);
  return row;
}

export function listPage(
  tx: Tx,
  tenantId: string,
  o: {
    learnerId?: string;
    status?: EnrollmentRow['status'];
    cursor: Cursor | undefined;
    limit: number;
    access?: SQL;
  },
) {
  return tx
    .select({
      ...getTableColumns(enrollments),
      learnerCode: learners.code,
      learnerName: learners.fullName,
      courseCode: courses.code,
      courseName: courses.name,
      coursePricingModel: courses.pricingModel,
      ts: createdAtText(enrollments.createdAt),
    })
    .from(enrollments)
    .innerJoin(
      learners,
      and(eq(learners.id, enrollments.learnerId), eq(learners.tenantId, enrollments.tenantId)),
    )
    .innerJoin(
      courses,
      and(eq(courses.id, enrollments.courseId), eq(courses.tenantId, enrollments.tenantId)),
    )
    .where(
      and(
        eq(enrollments.tenantId, tenantId),
        isNull(learners.deletedAt),
        o.learnerId ? eq(enrollments.learnerId, o.learnerId) : undefined,
        o.status ? eq(enrollments.status, o.status) : undefined,
        o.access,
        cursorCondition(enrollments.createdAt, enrollments.id, o.cursor),
      ),
    )
    .orderBy(desc(enrollments.createdAt), desc(enrollments.id))
    .limit(o.limit + 1);
}

/** Names for one enrollment (the detail view). */
export async function namesFor(
  tx: Tx,
  tenantId: string,
  e: Pick<EnrollmentRow, 'learnerId' | 'courseId'>,
) {
  const [l] = await tx
    .select({ code: learners.code, fullName: learners.fullName })
    .from(learners)
    .where(and(eq(learners.tenantId, tenantId), eq(learners.id, e.learnerId)));
  const [c] = await tx
    .select({ code: courses.code, name: courses.name, pricingModel: courses.pricingModel })
    .from(courses)
    .where(and(eq(courses.tenantId, tenantId), eq(courses.id, e.courseId)));
  return { learner: l, course: c };
}

export async function findOpenFor(tx: Tx, tenantId: string, learnerId: string, courseId: string) {
  const [row] = await tx
    .select({ id: enrollments.id, status: enrollments.status, code: enrollments.code })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.tenantId, tenantId),
        eq(enrollments.learnerId, learnerId),
        eq(enrollments.courseId, courseId),
        inArray(enrollments.status, OPEN_STATUSES),
      ),
    )
    .limit(1);
  return row;
}

export async function insert(tx: Tx, row: EnrollmentInsert): Promise<EnrollmentRow> {
  const [created] = await tx.insert(enrollments).values(row).returning();
  return created!;
}

/** Optimistic locking: when `expectedVersion` is given, the update only matches that version. */
export async function update(
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<EnrollmentInsert>,
  expectedVersion?: number,
): Promise<EnrollmentRow | undefined> {
  const [row] = await tx
    .update(enrollments)
    .set(patch)
    .where(
      and(
        eq(enrollments.tenantId, tenantId),
        eq(enrollments.id, id),
        expectedVersion != null ? eq(enrollments.version, expectedVersion) : undefined,
      ),
    )
    .returning();
  return row;
}

// ── entitlements ────────────────────────────────────────────────────────────
export const entitlementsFor = (tx: Tx, tenantId: string, enrollmentId: string) =>
  tx
    .select()
    .from(enrollmentEntitlements)
    .where(
      and(
        eq(enrollmentEntitlements.tenantId, tenantId),
        eq(enrollmentEntitlements.enrollmentId, enrollmentId),
      ),
    );

export async function insertEntitlements(
  tx: Tx,
  rows: (typeof enrollmentEntitlements.$inferInsert)[],
): Promise<void> {
  if (rows.length > 0) await tx.insert(enrollmentEntitlements).values(rows);
}

// ── installments ────────────────────────────────────────────────────────────
export const installmentsFor = (tx: Tx, tenantId: string, enrollmentId: string) =>
  tx
    .select()
    .from(enrollmentInstallments)
    .where(
      and(
        eq(enrollmentInstallments.tenantId, tenantId),
        eq(enrollmentInstallments.enrollmentId, enrollmentId),
      ),
    )
    .orderBy(asc(enrollmentInstallments.sequenceNo));

export async function insertInstallments(tx: Tx, rows: InstallmentInsert[]): Promise<void> {
  if (rows.length > 0) await tx.insert(enrollmentInstallments).values(rows);
}

export const deleteInstallments = (tx: Tx, tenantId: string, enrollmentId: string) =>
  tx
    .delete(enrollmentInstallments)
    .where(
      and(
        eq(enrollmentInstallments.tenantId, tenantId),
        eq(enrollmentInstallments.enrollmentId, enrollmentId),
      ),
    );

/** Mark everything still unpaid as waived (cancelled enrollment). Paid installments stay as they are. */
export const waiveUnpaidInstallments = (
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  userId: string,
) =>
  tx
    .update(enrollmentInstallments)
    .set({ status: 'waived', updatedBy: userId })
    .where(
      and(
        eq(enrollmentInstallments.tenantId, tenantId),
        eq(enrollmentInstallments.enrollmentId, enrollmentId),
        inArray(enrollmentInstallments.status, ['upcoming', 'due', 'overdue']),
      ),
    );

/** The installments that fall due when the enrollment starts become `due`. */
export const markOnEnrollmentDue = (
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  userId: string,
) =>
  tx
    .update(enrollmentInstallments)
    .set({ status: 'due', updatedBy: userId })
    .where(
      and(
        eq(enrollmentInstallments.tenantId, tenantId),
        eq(enrollmentInstallments.enrollmentId, enrollmentId),
        eq(enrollmentInstallments.dueTrigger, 'on_enrollment'),
        eq(enrollmentInstallments.status, 'upcoming'),
      ),
    );

// ── agreements ──────────────────────────────────────────────────────────────
export async function agreementFor(
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
): Promise<AgreementRow | undefined> {
  const [row] = await tx
    .select()
    .from(enrollmentAgreements)
    .where(
      and(
        eq(enrollmentAgreements.tenantId, tenantId),
        eq(enrollmentAgreements.enrollmentId, enrollmentId),
      ),
    )
    .limit(1);
  return row;
}

export async function insertAgreement(
  tx: Tx,
  row: typeof enrollmentAgreements.$inferInsert,
): Promise<AgreementRow> {
  const [created] = await tx.insert(enrollmentAgreements).values(row).returning();
  return created!;
}

export async function updateAgreement(
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<typeof enrollmentAgreements.$inferInsert>,
  onlyIfStatus?: AgreementRow['status'],
): Promise<AgreementRow | undefined> {
  const [row] = await tx
    .update(enrollmentAgreements)
    .set(patch)
    .where(
      and(
        eq(enrollmentAgreements.tenantId, tenantId),
        eq(enrollmentAgreements.id, id),
        onlyIfStatus ? eq(enrollmentAgreements.status, onlyIfStatus) : undefined,
      ),
    )
    .returning();
  return row;
}

// ── signing links ───────────────────────────────────────────────────────────
export async function insertToken(tx: Tx, row: typeof accessTokens.$inferInsert): Promise<void> {
  await tx.insert(accessTokens).values(row);
}

export const revokeTokensFor = (tx: Tx, tenantId: string, agreementId: string) =>
  tx
    .update(accessTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(accessTokens.tenantId, tenantId),
        eq(accessTokens.purpose, 'agreement_signing'),
        eq(accessTokens.subjectId, agreementId),
        isNull(accessTokens.revokedAt),
      ),
    );

export async function findToken(tx: Tx, tenantId: string, tokenHash: string) {
  const [row] = await tx
    .select()
    .from(accessTokens)
    .where(
      and(
        eq(accessTokens.tenantId, tenantId),
        eq(accessTokens.purpose, 'agreement_signing'),
        eq(accessTokens.tokenHash, tokenHash),
      ),
    )
    .limit(1);
  return row;
}

export const touchToken = (tx: Tx, tenantId: string, id: string) =>
  tx
    .update(accessTokens)
    .set({ useCount: sql`${accessTokens.useCount} + 1`, lastUsedAt: new Date() })
    .where(and(eq(accessTokens.tenantId, tenantId), eq(accessTokens.id, id)));

export const agreementById = async (tx: Tx, tenantId: string, id: string) => {
  const [row] = await tx
    .select()
    .from(enrollmentAgreements)
    .where(and(eq(enrollmentAgreements.tenantId, tenantId), eq(enrollmentAgreements.id, id)))
    .limit(1);
  return row;
};

// ── usage (course countdown) ────────────────────────────────────────────────
export interface UsageRow extends Record<string, unknown> {
  component_type: string;
  quantity_total: number | null;
  consumed: number;
  booked: number;
  remaining: number | null;
}

export async function usageFor(
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
): Promise<UsageRow[]> {
  const res = await tx.execute<UsageRow>(sql`
    select component_type, quantity_total, consumed::int as consumed, booked::int as booked, remaining::int as remaining
    from v_enrollment_usage
    where tenant_id = ${tenantId}::uuid and enrollment_id = ${enrollmentId}::uuid
  `);
  return res.rows;
}

// ── for the learner timeline ────────────────────────────────────────────────
export const listForLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select({ ...getTableColumns(enrollments), courseName: courses.name })
    .from(enrollments)
    .innerJoin(
      courses,
      and(eq(courses.id, enrollments.courseId), eq(courses.tenantId, enrollments.tenantId)),
    )
    .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.learnerId, learnerId)))
    .orderBy(asc(enrollments.createdAt));

export const agreementsForLearner = (tx: Tx, tenantId: string, learnerId: string) =>
  tx
    .select({
      enrollmentId: enrollmentAgreements.enrollmentId,
      signedAt: enrollmentAgreements.signedAt,
      signerName: enrollmentAgreements.signerName,
      status: enrollmentAgreements.status,
    })
    .from(enrollmentAgreements)
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.id, enrollmentAgreements.enrollmentId),
        eq(enrollments.tenantId, enrollmentAgreements.tenantId),
      ),
    )
    .where(and(eq(enrollmentAgreements.tenantId, tenantId), eq(enrollments.learnerId, learnerId)));

/** The bare row, no visibility rule: for other modules and internal flows that already decided who may ask. */
export async function findAny(
  tx: Tx,
  tenantId: string,
  id: string,
): Promise<EnrollmentRow | undefined> {
  const [row] = await tx
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.tenantId, tenantId), eq(enrollments.id, id)))
    .limit(1);
  return row;
}

export const updateInstallment = (
  tx: Tx,
  tenantId: string,
  id: string,
  patch: Partial<InstallmentInsert>,
) =>
  tx
    .update(enrollmentInstallments)
    .set(patch)
    .where(and(eq(enrollmentInstallments.tenantId, tenantId), eq(enrollmentInstallments.id, id)));

/** The instalments whose trigger has now happened (for example the driving test was booked) become due. */
export const markTriggerDue = (
  tx: Tx,
  tenantId: string,
  enrollmentId: string,
  trigger: InstallmentRow['dueTrigger'],
  userId: string | null,
) =>
  tx
    .update(enrollmentInstallments)
    .set({ status: 'due', updatedBy: userId })
    .where(
      and(
        eq(enrollmentInstallments.tenantId, tenantId),
        eq(enrollmentInstallments.enrollmentId, enrollmentId),
        eq(enrollmentInstallments.dueTrigger, trigger),
        eq(enrollmentInstallments.status, 'upcoming'),
      ),
    );

export const installmentsForMany = (tx: Tx, tenantId: string, enrollmentIds: string[]) =>
  enrollmentIds.length === 0
    ? Promise.resolve([] as InstallmentRow[])
    : tx
        .select()
        .from(enrollmentInstallments)
        .where(
          and(
            eq(enrollmentInstallments.tenantId, tenantId),
            inArray(enrollmentInstallments.enrollmentId, enrollmentIds),
          ),
        )
        .orderBy(asc(enrollmentInstallments.sequenceNo));
