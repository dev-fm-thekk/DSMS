import { AppError } from '@/core/errors/app-error';
import type { Tx } from '@/db/client';
import * as repo from './tenants.repository';

export type LimitedResource = 'vehicles' | 'instructors' | 'active_learners';

/**
 * Plan enforcement (PLAN.md §3A.5). Call it inside the transaction that CREATES the vehicle / instructor / learner,
 * before the insert. Throws 403 PLAN_LIMIT_REACHED with {resource, limit, current, plan}.
 * Unlimited plans have a null limit and always pass. A platform admin's per-school override is already folded
 * into the usage view.
 */
export async function assertWithinPlanLimit(
  tx: Tx,
  tenantId: string,
  resource: LimitedResource,
  adding = 1,
): Promise<void> {
  const usage = await repo.findUsage(tx, tenantId);
  if (!usage) throw new AppError('NOT_A_MEMBER');
  const [current, limit] =
    resource === 'vehicles'
      ? [usage.vehicles, usage.maxVehicles]
      : resource === 'instructors'
        ? [usage.instructors, usage.maxInstructors]
        : [usage.activeLearners, usage.maxActiveLearners];
  if (limit != null && (current ?? 0) + adding > limit) {
    throw new AppError('PLAN_LIMIT_REACHED', {
      message: `Your ${usage.planCode} plan allows ${limit} ${resource.replace('_', ' ')}. Contact support to upgrade.`,
      details: { resource, limit, current, plan: usage.planCode },
    });
  }
}

/** Like assertWithinPlanLimit but answers yes/no (for readiness checklists). */
export async function isWithinPlanLimit(
  tx: Tx,
  tenantId: string,
  resource: LimitedResource,
  adding = 1,
): Promise<boolean> {
  try {
    await assertWithinPlanLimit(tx, tenantId, resource, adding);
    return true;
  } catch (e) {
    if (e instanceof AppError && e.code === 'PLAN_LIMIT_REACHED') return false;
    throw e;
  }
}
