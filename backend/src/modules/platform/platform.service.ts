import { withPlatform } from '@/db/client';
import { AppError } from '@/core/errors/app-error';
import { findPgError } from '@/core/errors/db-errors';
import { logAudit } from '@/core/audit';
import { invalidateTenantCache } from '@/core/tenancy/tenant-directory';
import { buildPage, decodeOffsetCursor } from '@/core/http/pagination';
import { provisionTenant, type ProvisionInput } from '@/modules/tenants';
import * as repo from './platform.repository';

export async function listTenants(query: {
  cursor?: string;
  limit: number;
  q?: string;
  status?: string;
  planCode?: string;
}) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withPlatform((tx) => repo.listTenants(tx, { ...query, offset }));
  return buildPage(rows, query.limit, offset);
}

export async function getTenant(id: string) {
  const found = await withPlatform(async (tx) => {
    const tenant = await repo.findTenantById(tx, id);
    return tenant ? { tenant, owners: await repo.listOwners(tx, id) } : null;
  });
  if (!found) throw new AppError('NOT_FOUND');
  return { ...found.tenant, owners: found.owners };
}

export async function createTenant(actorId: string, input: ProvisionInput) {
  const created = await provisionTenant({ ...input, createdByUserId: actorId });
  invalidateTenantCache(input.slug);
  return getTenant(created.tenantId);
}

export async function updateTenant(
  actorId: string,
  id: string,
  input: { name?: string; slug?: string },
) {
  try {
    const updated = await withPlatform(async (tx) => {
      const existing = await repo.findTenantById(tx, id);
      if (!existing) throw new AppError('NOT_FOUND');
      const row = await repo.updateTenant(tx, id, input);
      await logAudit(tx, {
        tenantId: id,
        actorUserId: actorId,
        action: 'update',
        entityType: 'tenant',
        entityId: id,
        changes: input,
      });
      return row;
    });
    invalidateTenantCache();
    return updated;
  } catch (err) {
    const pg = findPgError(err);
    if (pg?.code === '23505' && pg.constraint === 'tenants_slug_key') {
      throw new AppError('SLUG_TAKEN', { cause: err });
    }
    throw err;
  }
}

export async function suspendTenant(actorId: string, id: string, reason?: string) {
  return changeTenantStatus(actorId, id, 'suspended', reason);
}

export async function reactivateTenant(actorId: string, id: string) {
  return changeTenantStatus(actorId, id, 'active');
}

export async function changeTenantStatus(
  actorId: string,
  id: string,
  status: string,
  reason?: string,
) {
  const updated = await withPlatform(async (tx) => {
    const existing = await repo.findTenantById(tx, id);
    if (!existing) throw new AppError('NOT_FOUND');
    const row = await repo.setTenantStatus(tx, id, status, reason);
    await logAudit(tx, {
      tenantId: id,
      actorUserId: actorId,
      action: 'status_change',
      entityType: 'tenant',
      entityId: id,
      changes: { from: existing.status, to: status, reason: reason ?? null },
    });
    return row;
  });
  invalidateTenantCache();
  return updated;
}

export async function updateTenantPlan(
  actorId: string,
  id: string,
  input: {
    planCode?: string;
    planOverrides?: Record<string, unknown>;
    trialEndsAt?: string | null;
  },
) {
  const updated = await withPlatform(async (tx) => {
    const existing = await repo.findTenantById(tx, id);
    if (!existing) throw new AppError('NOT_FOUND');
    let planId: string | undefined;
    if (input.planCode) {
      const plan = await repo.findPlanByCode(tx, input.planCode);
      if (!plan)
        throw new AppError('VALIDATION_ERROR', { message: `Unknown plan "${input.planCode}".` });
      planId = plan.id;
    }
    await repo.updateTenantPlan(tx, id, {
      planId,
      planOverrides: input.planOverrides,
      trialEndsAt: input.trialEndsAt,
    });
    await logAudit(tx, {
      tenantId: id,
      actorUserId: actorId,
      action: 'update',
      entityType: 'tenant_plan',
      entityId: id,
      changes: input,
    });
    return repo.findTenantById(tx, id);
  });
  invalidateTenantCache();
  return updated;
}

export async function listPlans() {
  return { data: await withPlatform((tx) => repo.listPlans(tx)) };
}

export async function createPlan(
  actorId: string,
  input: {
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
) {
  return withPlatform(async (tx) => {
    const created = await repo.insertPlan(tx, input);
    await logAudit(tx, {
      tenantId: null,
      actorUserId: actorId,
      action: 'create',
      entityType: 'plan',
      entityId: String(created!.id),
      changes: input,
    });
    return created;
  });
}

export async function updatePlan(
  actorId: string,
  id: string,
  input: {
    name?: string;
    monthlyPricePaise?: number | null;
    maxVehicles?: number | null;
    maxInstructors?: number | null;
    maxActiveLearners?: number | null;
    features?: Record<string, boolean>;
    isPublic?: boolean;
    sortOrder?: number;
  },
) {
  const updated = await withPlatform(async (tx) => {
    const row = await repo.updatePlan(tx, id, input);
    if (!row) throw new AppError('NOT_FOUND');
    await logAudit(tx, {
      tenantId: null,
      actorUserId: actorId,
      action: 'update',
      entityType: 'plan',
      entityId: id,
      changes: input,
    });
    return row;
  });
  invalidateTenantCache();
  return updated;
}

export async function listAudit(query: {
  cursor?: string;
  limit: number;
  tenantId?: string;
  entityType?: string;
}) {
  const offset = decodeOffsetCursor(query.cursor);
  const rows = await withPlatform((tx) => repo.listPlatformAudit(tx, { ...query, offset }));
  return buildPage(rows, query.limit, offset);
}
