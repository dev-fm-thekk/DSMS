import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  ilike,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Tx } from '@/db/client';
import {
  courses,
  enquiries,
  enquiryActivities,
  learners,
  membershipRoles,
  tenantMemberships,
  users,
} from '@/db/tables';
import { createdAtText, cursorCondition, type Cursor } from '@/core/http/pagination';

export type EnquiryRow = typeof enquiries.$inferSelect;
export type EnquiryInsert = typeof enquiries.$inferInsert;
type Status = EnquiryRow['status'];

export const CLOSED: Status[] = ['converted', 'lost'];
const open = notInArray(enquiries.status, CLOSED);

/** An enquiry with the course name and assignee name joined in. */
const withNames = {
  ...getTableColumns(enquiries),
  courseCode: courses.code,
  courseName: courses.name,
  assigneeName: users.fullName,
};
export type EnquiryWithNames = EnquiryRow & {
  courseCode: string | null;
  courseName: string | null;
  assigneeName: string | null;
};

function joined(tx: Tx) {
  return tx
    .select({ ...withNames, ts: createdAtText(enquiries.createdAt) })
    .from(enquiries)
    .leftJoin(
      courses,
      and(eq(courses.id, enquiries.interestedCourseId), eq(courses.tenantId, enquiries.tenantId)),
    )
    .leftJoin(users, eq(users.id, enquiries.assignedTo));
}

export interface ListFilter {
  q?: string;
  status?: Status;
  open?: boolean;
  source?: EnquiryRow['source'];
  assignedTo?: 'unassigned' | string;
  overdueBefore?: Date;
  dueBetween?: { from: Date; to: Date };
}

function filterConditions(tenantId: string, f: ListFilter): (SQL | undefined)[] {
  const escaped = f.q?.replace(/[\\%_]/g, '\\$&');
  const digits = f.q?.replace(/\D/g, '') ?? '';
  return [
    eq(enquiries.tenantId, tenantId),
    f.status ? eq(enquiries.status, f.status) : undefined,
    f.open === true ? open : f.open === false ? inArray(enquiries.status, CLOSED) : undefined,
    f.source ? eq(enquiries.source, f.source) : undefined,
    f.assignedTo === 'unassigned'
      ? isNull(enquiries.assignedTo)
      : f.assignedTo
        ? eq(enquiries.assignedTo, f.assignedTo)
        : undefined,
    f.overdueBefore ? and(open, lt(enquiries.nextFollowUpAt, f.overdueBefore)) : undefined,
    f.dueBetween
      ? and(
          open,
          gte(enquiries.nextFollowUpAt, f.dueBetween.from),
          lt(enquiries.nextFollowUpAt, f.dueBetween.to),
        )
      : undefined,
    escaped
      ? or(
          ilike(enquiries.fullName, `%${escaped}%`),
          ilike(enquiries.code, `${escaped}%`),
          digits.length >= 3 ? sql`${enquiries.phone} like ${'%' + digits + '%'}` : undefined,
        )
      : undefined,
  ];
}

export function listPage(
  tx: Tx,
  tenantId: string,
  f: ListFilter,
  cursor: Cursor | undefined,
  limit: number,
) {
  return joined(tx)
    .where(
      and(
        ...filterConditions(tenantId, f),
        cursorCondition(enquiries.createdAt, enquiries.id, cursor),
      ),
    )
    .orderBy(desc(enquiries.createdAt), desc(enquiries.id))
    .limit(limit + 1);
}

export async function findById(tx: Tx, tenantId: string, id: string) {
  const [row] = await joined(tx)
    .where(and(eq(enquiries.tenantId, tenantId), eq(enquiries.id, id)))
    .limit(1);
  return row;
}

export async function insert(tx: Tx, row: EnquiryInsert) {
  const [created] = await tx
    .insert(enquiries)
    .values(row)
    .returning({ id: enquiries.id, code: enquiries.code });
  return created!;
}

export const update = (tx: Tx, tenantId: string, id: string, patch: Partial<EnquiryInsert>) =>
  tx
    .update(enquiries)
    .set({ ...patch, updatedAt: new Date() })
    .where(and(eq(enquiries.tenantId, tenantId), eq(enquiries.id, id)));

// ── activities ──────────────────────────────────────────────────────────────
export const insertActivity = (tx: Tx, row: typeof enquiryActivities.$inferInsert) =>
  tx.insert(enquiryActivities).values(row);

export const activitiesFor = (tx: Tx, tenantId: string, enquiryId: string) =>
  tx
    .select({
      id: enquiryActivities.id,
      type: enquiryActivities.activityType,
      notes: enquiryActivities.notes,
      fromStatus: enquiryActivities.fromStatus,
      toStatus: enquiryActivities.toStatus,
      nextFollowUpAt: enquiryActivities.nextFollowUpAt,
      performedAt: enquiryActivities.performedAt,
      performerId: users.id,
      performerName: users.fullName,
    })
    .from(enquiryActivities)
    .leftJoin(users, eq(users.id, enquiryActivities.performedBy))
    .where(
      and(eq(enquiryActivities.tenantId, tenantId), eq(enquiryActivities.enquiryId, enquiryId)),
    )
    .orderBy(desc(enquiryActivities.performedAt), desc(enquiryActivities.id));

// ── lookups used for validation and hints ───────────────────────────────────
export async function courseIsActive(tx: Tx, tenantId: string, id: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(
        eq(courses.tenantId, tenantId),
        eq(courses.id, id),
        eq(courses.isActive, true),
        isNull(courses.deletedAt),
      ),
    )
    .limit(1);
  return !!row;
}

/** Enquiries are worked by office staff, managers and owners. */
export async function isStaffMember(tx: Tx, tenantId: string, userId: string): Promise<boolean> {
  const [row] = await tx
    .select({ userId: membershipRoles.userId })
    .from(membershipRoles)
    .innerJoin(
      tenantMemberships,
      and(
        eq(tenantMemberships.tenantId, membershipRoles.tenantId),
        eq(tenantMemberships.userId, membershipRoles.userId),
      ),
    )
    .where(
      and(
        eq(membershipRoles.tenantId, tenantId),
        eq(membershipRoles.userId, userId),
        inArray(membershipRoles.role, ['owner', 'manager', 'office_staff']),
        eq(tenantMemberships.status, 'active'),
      ),
    )
    .limit(1);
  return !!row;
}

/** Same phone already in the system: open enquiries and learners. A hint for staff, never a block. */
export async function phoneDuplicates(
  tx: Tx,
  tenantId: string,
  phone: string,
  excludeEnquiryId?: string,
) {
  const enquiryHits = await tx
    .select({
      id: enquiries.id,
      code: enquiries.code,
      fullName: enquiries.fullName,
      status: enquiries.status,
    })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.tenantId, tenantId),
        eq(enquiries.phone, phone),
        open,
        excludeEnquiryId ? sql`${enquiries.id} <> ${excludeEnquiryId}` : undefined,
      ),
    )
    .orderBy(desc(enquiries.createdAt))
    .limit(5);
  // read-only look at learners (same database, no business logic)
  const learnerHits = await tx
    .select({
      id: learners.id,
      code: learners.code,
      fullName: learners.fullName,
      status: learners.status,
    })
    .from(learners)
    .where(
      and(eq(learners.tenantId, tenantId), eq(learners.phone, phone), isNull(learners.deletedAt)),
    )
    .orderBy(asc(learners.createdAt))
    .limit(5);
  return { enquiryHits, learnerHits };
}

// ── pipeline numbers ────────────────────────────────────────────────────────
export async function summary(
  tx: Tx,
  tenantId: string,
  now: Date,
  dayFrom: Date,
  dayTo: Date,
  since: Date,
) {
  const byStatus = await tx
    .select({ status: enquiries.status, n: count() })
    .from(enquiries)
    .where(eq(enquiries.tenantId, tenantId))
    .groupBy(enquiries.status);
  const [overdue] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.tenantId, tenantId), open, lt(enquiries.nextFollowUpAt, now)));
  const [today] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.tenantId, tenantId),
        open,
        gte(enquiries.nextFollowUpAt, dayFrom),
        lt(enquiries.nextFollowUpAt, dayTo),
      ),
    );
  const [unassigned] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.tenantId, tenantId), open, isNull(enquiries.assignedTo)));
  const [created] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.tenantId, tenantId), gte(enquiries.createdAt, since)));
  const [converted] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.tenantId, tenantId),
        eq(enquiries.status, 'converted'),
        gte(enquiries.convertedAt, since),
      ),
    );
  return {
    byStatus,
    overdue: overdue?.n ?? 0,
    dueToday: today?.n ?? 0,
    unassigned: unassigned?.n ?? 0,
    created: created?.n ?? 0,
    converted: converted?.n ?? 0,
  };
}

export const activitiesForEnquiry = (tx: Tx, tenantId: string, enquiryId: string) =>
  tx
    .select({
      id: enquiryActivities.id,
      type: enquiryActivities.activityType,
      notes: enquiryActivities.notes,
      toStatus: enquiryActivities.toStatus,
      performedAt: enquiryActivities.performedAt,
      performerId: users.id,
      performerName: users.fullName,
    })
    .from(enquiryActivities)
    .leftJoin(users, eq(users.id, enquiryActivities.performedBy))
    .where(
      and(eq(enquiryActivities.tenantId, tenantId), eq(enquiryActivities.enquiryId, enquiryId)),
    )
    .orderBy(desc(enquiryActivities.performedAt));
