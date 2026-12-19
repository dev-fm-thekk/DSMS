import { and, count, eq, isNull, ne } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import {
  courses,
  enquiries,
  invoices,
  plans,
  tenantMemberships,
  tenantProfile,
  tenants,
  vTenantUsage,
} from '@/db/tables';

/**
 * School-scoped queries (run through withTenant, so RLS applies). Every query also names the tenant explicitly:
 * RLS is the guarantee, the explicit filter is the second belt.
 */

export async function findProfile(tx: Tx, tenantId: string) {
  const [row] = await tx
    .select()
    .from(tenantProfile)
    .where(eq(tenantProfile.tenantId, tenantId))
    .limit(1);
  return row;
}

export type ProfilePatch = Partial<
  Pick<
    typeof tenantProfile.$inferInsert,
    | 'legalName'
    | 'displayName'
    | 'gstin'
    | 'stateCode'
    | 'address'
    | 'city'
    | 'pincode'
    | 'phone'
    | 'email'
    | 'timezone'
    | 'brandColour'
    | 'invoicePrefix'
    | 'logoFileId'
  >
>;

export async function updateProfile(tx: Tx, tenantId: string, userId: string, patch: ProfilePatch) {
  const [row] = await tx
    .update(tenantProfile)
    .set({ ...patch, updatedAt: new Date(), updatedBy: userId })
    .where(eq(tenantProfile.tenantId, tenantId))
    .returning();
  return row;
}

export async function hasIssuedInvoices(tx: Tx, tenantId: string): Promise<boolean> {
  const [row] = await tx
    .select({ n: count() })
    .from(invoices)
    .where(and(eq(invoices.tenantId, tenantId), ne(invoices.status, 'draft')));
  return (row?.n ?? 0) > 0;
}

/** This school's plan name and trial end (the `tenants` table only shows a school its own row). */
export async function findPlanSummary(tx: Tx, tenantId: string) {
  const [row] = await tx
    .select({
      planCode: plans.code,
      planName: plans.name,
      trialEndsAt: tenants.trialEndsAt,
      status: tenants.status,
    })
    .from(tenants)
    .innerJoin(plans, eq(plans.id, tenants.planId))
    .where(eq(tenants.id, tenantId))
    .limit(1);
  return row;
}

export async function findUsage(tx: Tx, tenantId: string) {
  const [row] = await tx
    .select()
    .from(vTenantUsage)
    .where(eq(vTenantUsage.tenantId, tenantId))
    .limit(1);
  return row;
}

/** Counts behind the "get started" checklist. */
export async function checklistCounts(tx: Tx, tenantId: string) {
  const [activeCourses] = await tx
    .select({ n: count() })
    .from(courses)
    .where(
      and(eq(courses.tenantId, tenantId), eq(courses.isActive, true), isNull(courses.deletedAt)),
    );
  const [members] = await tx
    .select({ n: count() })
    .from(tenantMemberships)
    .where(and(eq(tenantMemberships.tenantId, tenantId), eq(tenantMemberships.status, 'active')));
  const [firstEnquiries] = await tx
    .select({ n: count() })
    .from(enquiries)
    .where(eq(enquiries.tenantId, tenantId));
  return {
    courses: activeCourses?.n ?? 0,
    members: members?.n ?? 0,
    enquiries: firstEnquiries?.n ?? 0,
  };
}
