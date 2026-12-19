import type { PlanLimitKey } from '@dsms/shared';
import type { Tx } from '@/db/client';
import { one, sql } from '@/db/sql';
import { AppError } from '@/core/errors/app-error';

export interface TenantUsageRow extends Record<string, unknown> {
  tenant_id: string;
  slug: string;
  name: string;
  status: string;
  plan_code: string;
  vehicles: number;
  instructors: number;
  active_learners: number;
  max_vehicles: number | null;
  max_instructors: number | null;
  max_active_learners: number | null;
}

const LIMIT_MAP: Record<
  PlanLimitKey,
  { current: keyof TenantUsageRow; max: keyof TenantUsageRow }
> = {
  max_vehicles: { current: 'vehicles', max: 'max_vehicles' },
  max_instructors: { current: 'instructors', max: 'max_instructors' },
  max_active_learners: { current: 'active_learners', max: 'max_active_learners' },
};

/** Enforce a school's plan limit (PLAN.md §3A.5). Throws 403 PLAN_LIMIT_REACHED when at or above limit. */
export async function assertPlanLimit(tx: Tx, limitKey: PlanLimitKey): Promise<void> {
  const usage = await one<TenantUsageRow>(tx, sql`SELECT * FROM v_tenant_usage LIMIT 1`);
  if (!usage) return;
  const cols = LIMIT_MAP[limitKey];
  const limit = usage[cols.max] as number | null;
  if (limit === null || limit === undefined) return;
  const current = Number(usage[cols.current] ?? 0);
  if (current >= limit) {
    throw new AppError('PLAN_LIMIT_REACHED', {
      details: { limitKey, limit, current, plan: usage.plan_code },
    });
  }
}
