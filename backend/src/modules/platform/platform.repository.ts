import type { Tx } from '@/db/client';
import { one, rows, sql } from '@/db/sql';

export const listTenants = (
  tx: Tx,
  args: { q?: string; status?: string; planCode?: string; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT t.id, t.slug, t.name, t.status, t.plan_id, p.code AS plan_code, p.name AS plan_name,
               t.plan_overrides, t.trial_ends_at, t.suspended_at, t.suspended_reason, t.cancelled_at,
               t.created_at, t.updated_at,
               u.vehicles, u.instructors, u.active_learners,
               u.max_vehicles, u.max_instructors, u.max_active_learners
        FROM tenants t
        JOIN plans p ON p.id = t.plan_id
        LEFT JOIN v_tenant_usage u ON u.tenant_id = t.id
        WHERE 1=1
          ${args.status ? sql`AND t.status = ${args.status}::tenant_status` : sql``}
          ${args.planCode ? sql`AND p.code = ${args.planCode}` : sql``}
          ${args.q ? sql`AND (t.name ILIKE ${'%' + args.q + '%'} OR t.slug ILIKE ${'%' + args.q + '%'})` : sql``}
        ORDER BY t.created_at DESC, t.slug ASC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );

export const findTenantById = (tx: Tx, id: string) =>
  one<Record<string, unknown>>(
    tx,
    sql`SELECT t.id, t.slug, t.name, t.status, t.plan_id, p.code AS plan_code, p.name AS plan_name,
               t.plan_overrides, t.trial_ends_at, t.suspended_at, t.suspended_reason, t.cancelled_at,
               t.created_at, t.updated_at,
               tp.legal_name, tp.display_name, tp.gstin, tp.state_code, tp.address, tp.city, tp.pincode, tp.phone, tp.email,
               tp.timezone, tp.invoice_prefix,
               u.vehicles, u.instructors, u.active_learners,
               u.max_vehicles, u.max_instructors, u.max_active_learners
        FROM tenants t
        JOIN plans p ON p.id = t.plan_id
        LEFT JOIN tenant_profile tp ON tp.tenant_id = t.id
        LEFT JOIN v_tenant_usage u ON u.tenant_id = t.id
        WHERE t.id = ${id}`,
  );

/** Who owns a school: the contact the platform operator calls about the plan, a suspension or a problem. */
export const listOwners = (tx: Tx, tenantId: string) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT u.id, u.full_name, u.phone, u.email
        FROM tenant_memberships m
        JOIN membership_roles r ON r.tenant_id = m.tenant_id AND r.user_id = m.user_id AND r.role = 'owner'
        JOIN users u ON u.id = m.user_id
        WHERE m.tenant_id = ${tenantId} AND m.status = 'active'
        ORDER BY m.created_at ASC`,
  );

export const updateTenant = (tx: Tx, id: string, v: { name?: string; slug?: string }) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE tenants
        SET name = COALESCE(${v.name ?? null}, name),
            slug = COALESCE(${v.slug ?? null}, slug)
        WHERE id = ${id}
        RETURNING id, slug, name, status`,
  );

export const setTenantStatus = (tx: Tx, id: string, status: string, reason?: string | null) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE tenants
        SET status = ${status}::tenant_status,
            trial_ends_at = CASE WHEN ${status === 'trialing'} THEN COALESCE(trial_ends_at, now() + interval '14 days') ELSE trial_ends_at END,
            suspended_at = CASE WHEN ${status === 'suspended'} THEN COALESCE(suspended_at, now()) WHEN ${status === 'active' || status === 'trialing' || status === 'past_due'} THEN NULL ELSE suspended_at END,
            suspended_reason = CASE WHEN ${status === 'suspended'} THEN ${reason ?? null} WHEN ${status === 'active' || status === 'trialing'} THEN NULL ELSE suspended_reason END,
            cancelled_at = CASE WHEN ${status === 'cancelled'} THEN COALESCE(cancelled_at, now()) ELSE cancelled_at END
        WHERE id = ${id}
        RETURNING id, slug, name, status, trial_ends_at, suspended_at, suspended_reason, cancelled_at`,
  );

export const findPlanByCode = (tx: Tx, code: string) =>
  one<{ id: string; code: string }>(tx, sql`SELECT id, code FROM plans WHERE code = ${code}`);

export const updateTenantPlan = (
  tx: Tx,
  id: string,
  v: { planId?: string; planOverrides?: Record<string, unknown>; trialEndsAt?: string | null },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE tenants
        SET plan_id = COALESCE(${v.planId ?? null}, plan_id),
            plan_overrides = CASE WHEN ${v.planOverrides !== undefined} THEN ${JSON.stringify(v.planOverrides ?? {})}::jsonb ELSE plan_overrides END,
            trial_ends_at = CASE WHEN ${v.trialEndsAt !== undefined} THEN ${v.trialEndsAt ?? null}::timestamptz ELSE trial_ends_at END
        WHERE id = ${id}
        RETURNING id, slug, name, status, plan_id, plan_overrides, trial_ends_at`,
  );

export const listPlans = (tx: Tx) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT id, code, name, monthly_price_paise, max_vehicles, max_instructors, max_active_learners,
               features, is_public, sort_order, created_at, updated_at
        FROM plans
        ORDER BY sort_order ASC, code ASC`,
  );

export const insertPlan = (
  tx: Tx,
  v: {
    code: string;
    name: string;
    monthlyPricePaise?: number | null;
    maxVehicles?: number | null;
    maxInstructors?: number | null;
    maxActiveLearners?: number | null;
    features: Record<string, boolean>;
    isPublic: boolean;
    sortOrder: number;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`INSERT INTO plans (code, name, monthly_price_paise, max_vehicles, max_instructors, max_active_learners, features, is_public, sort_order)
        VALUES (
          ${v.code}, ${v.name}, ${v.monthlyPricePaise ?? null},
          ${v.maxVehicles ?? null}, ${v.maxInstructors ?? null}, ${v.maxActiveLearners ?? null},
          ${JSON.stringify(v.features)}::jsonb, ${v.isPublic}, ${v.sortOrder}
        )
        RETURNING id, code, name, monthly_price_paise, max_vehicles, max_instructors, max_active_learners, features, is_public, sort_order`,
  );

export const updatePlan = (
  tx: Tx,
  id: string,
  v: {
    name?: string;
    monthlyPricePaise?: number | null;
    maxVehicles?: number | null;
    maxInstructors?: number | null;
    maxActiveLearners?: number | null;
    features?: Record<string, boolean>;
    isPublic?: boolean;
    sortOrder?: number;
  },
) =>
  one<Record<string, unknown>>(
    tx,
    sql`UPDATE plans SET
          name = COALESCE(${v.name ?? null}, name),
          monthly_price_paise = CASE WHEN ${v.monthlyPricePaise !== undefined} THEN ${v.monthlyPricePaise ?? null} ELSE monthly_price_paise END,
          max_vehicles = CASE WHEN ${v.maxVehicles !== undefined} THEN ${v.maxVehicles ?? null} ELSE max_vehicles END,
          max_instructors = CASE WHEN ${v.maxInstructors !== undefined} THEN ${v.maxInstructors ?? null} ELSE max_instructors END,
          max_active_learners = CASE WHEN ${v.maxActiveLearners !== undefined} THEN ${v.maxActiveLearners ?? null} ELSE max_active_learners END,
          features = CASE WHEN ${v.features !== undefined} THEN ${JSON.stringify(v.features ?? {})}::jsonb ELSE features END,
          is_public = COALESCE(${v.isPublic ?? null}, is_public),
          sort_order = COALESCE(${v.sortOrder ?? null}, sort_order)
        WHERE id = ${id}
        RETURNING id, code, name, monthly_price_paise, max_vehicles, max_instructors, max_active_learners, features, is_public, sort_order`,
  );

export const listPlatformAudit = (
  tx: Tx,
  args: { tenantId?: string; entityType?: string; limit: number; offset: number },
) =>
  rows<Record<string, unknown>>(
    tx,
    sql`SELECT a.id, a.tenant_id, t.name AS tenant_name, a.actor_user_id, u.full_name AS actor_name, a.action,
               a.entity_type, a.entity_id, a.changes, a.request_id, a.created_at
        FROM audit_logs a
        LEFT JOIN tenants t ON t.id = a.tenant_id
        LEFT JOIN users u ON u.id = a.actor_user_id
        WHERE 1=1
          ${args.tenantId ? sql`AND a.tenant_id = ${args.tenantId}` : sql``}
          ${args.entityType ? sql`AND a.entity_type = ANY(string_to_array(${args.entityType}, ','))` : sql``}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT ${args.limit + 1} OFFSET ${args.offset}`,
  );
