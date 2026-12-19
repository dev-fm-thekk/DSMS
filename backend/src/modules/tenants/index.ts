/** Public surface of the tenants module (schools: signup, profile, plan limits, provisioning). */
export { tenantsRouter } from './tenants.routes';
export { publicRouter } from './public.routes';
export { registerTenantsOpenApi } from './tenants.openapi';
export {
  provisionTenant,
  provisionInTx,
  type ProvisionInput,
  type ProvisionResult,
} from './provision';
export { STARTER_COURSES, STARTER_SHIFTS } from './starter-templates';
export {
  getAddressDefaults,
  getSchoolIdentity,
  getTenantTimezone,
  type SchoolIdentity,
} from './tenants.service';
export { assertWithinPlanLimit, isWithinPlanLimit, type LimitedResource } from './plan-limits';
