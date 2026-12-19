import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { courseComponents, coursePriceHistory, courses } from '@/db/tables';

export type CourseRow = typeof courses.$inferSelect;
export type CourseInsert = typeof courses.$inferInsert;
export type ComponentRow = typeof courseComponents.$inferSelect;

export function list(tx: Tx, tenantId: string, opts: { includeInactive: boolean }) {
  const where = opts.includeInactive
    ? eq(courses.tenantId, tenantId)
    : and(eq(courses.tenantId, tenantId), eq(courses.isActive, true), isNull(courses.deletedAt));
  return tx.select().from(courses).where(where).orderBy(asc(courses.sortOrder), asc(courses.name));
}

export async function findById(tx: Tx, tenantId: string, id: string) {
  const [row] = await tx
    .select()
    .from(courses)
    .where(and(eq(courses.tenantId, tenantId), eq(courses.id, id)))
    .limit(1);
  return row;
}

export async function findByCode(tx: Tx, tenantId: string, code: string) {
  const [row] = await tx
    .select({ id: courses.id, deletedAt: courses.deletedAt })
    .from(courses)
    .where(and(eq(courses.tenantId, tenantId), eq(courses.code, code)))
    .limit(1);
  return row;
}

export const componentsFor = (tx: Tx, tenantId: string, courseIds: string[]) =>
  courseIds.length === 0
    ? Promise.resolve([] as ComponentRow[])
    : tx
        .select()
        .from(courseComponents)
        .where(
          and(
            eq(courseComponents.tenantId, tenantId),
            inArray(courseComponents.courseId, courseIds),
          ),
        );

export async function insert(tx: Tx, row: CourseInsert) {
  const [created] = await tx.insert(courses).values(row).returning();
  return created!;
}

export async function update(tx: Tx, tenantId: string, id: string, patch: Partial<CourseInsert>) {
  const [row] = await tx
    .update(courses)
    .set(patch)
    .where(and(eq(courses.tenantId, tenantId), eq(courses.id, id)))
    .returning();
  return row;
}

export async function replaceComponents(
  tx: Tx,
  tenantId: string,
  courseId: string,
  components: {
    type: ComponentRow['componentType'];
    quantity: number | null;
    durationMinutes: number | null;
  }[],
) {
  await tx
    .delete(courseComponents)
    .where(and(eq(courseComponents.tenantId, tenantId), eq(courseComponents.courseId, courseId)));
  if (components.length === 0) return;
  await tx.insert(courseComponents).values(
    components.map((c) => ({
      tenantId,
      courseId,
      componentType: c.type,
      quantity: c.quantity,
      durationMinutes: c.durationMinutes,
    })),
  );
}

export async function insertPriceHistory(
  tx: Tx,
  row: {
    tenantId: string;
    courseId: string;
    pricePaise: number;
    extraLessonPricePaise: number | null;
    pricesIncludeGst: boolean;
    changeReason: string | null;
    changedBy: string;
  },
) {
  await tx.insert(coursePriceHistory).values(row);
}

export const priceHistory = (tx: Tx, tenantId: string, courseId: string) =>
  tx
    .select()
    .from(coursePriceHistory)
    .where(
      and(eq(coursePriceHistory.tenantId, tenantId), eq(coursePriceHistory.courseId, courseId)),
    )
    .orderBy(desc(coursePriceHistory.effectiveFrom));
