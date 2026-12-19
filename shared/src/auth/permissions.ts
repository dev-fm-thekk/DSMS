import type { UserRole } from '../enums';

/**
 * Role → permission matrix (PLAN.md §3.2). Permissions apply INSIDE one school.
 *
 * A permission is `resource:action`. For each one a role gets a scope:
 *   any    – every record in the school
 *   linked – only learners linked to the guardian
 *   own    – only the person's own records
 * Services combine the scope with a policy check (e.g. instructor `own` = lessons they teach).
 * Platform admins have a separate permission set and never reach tenant data.
 */
export type PermissionScope = 'any' | 'linked' | 'own';

type Matrix = Record<string, Partial<Record<UserRole, PermissionScope>>>;

const STAFF = ['owner', 'manager', 'office_staff'] as const;
const MGMT = ['owner', 'manager'] as const;

const grant = (roles: readonly UserRole[], scope: PermissionScope = 'any') =>
  Object.fromEntries(roles.map((r) => [r, scope])) as Partial<Record<UserRole, PermissionScope>>;

export const PERMISSION_MATRIX = {
  // CRM & people
  'enquiry:read': grant(STAFF),
  'enquiry:write': grant(STAFF),
  // an instructor sees the learners they teach (they have a lesson with them), not the whole school
  'learner:read': { ...grant(STAFF), instructor: 'own', learner: 'own', guardian: 'linked' },
  'learner:write': grant(STAFF),
  'document:read': { ...grant(STAFF), learner: 'own', guardian: 'linked' },
  'document:upload': { ...grant(STAFF), learner: 'own', guardian: 'linked' },
  'document:verify': grant(STAFF),

  // courses & enrollments
  'course:read': { ...grant(STAFF), instructor: 'any', learner: 'any', guardian: 'any' },
  'course:manage': grant(MGMT),
  'enrollment:read': { ...grant(STAFF), instructor: 'any', learner: 'own', guardian: 'linked' },
  'enrollment:write': grant(STAFF),
  'agreement:sign': { learner: 'own', guardian: 'linked' },

  // scheduling
  'lesson:read': { ...grant(STAFF), instructor: 'own', learner: 'own', guardian: 'linked' },
  'lesson:book': { ...grant(STAFF), learner: 'own', guardian: 'linked' },
  'lesson:run': { ...grant(MGMT), instructor: 'own' },
  'lesson_report:write': { ...grant(MGMT), instructor: 'own' },
  'schedule:read': { ...grant(STAFF), instructor: 'own' },
  'class_session:manage': { ...grant(STAFF), instructor: 'own' },
  'disruption:manage': grant(STAFF),

  // instructors
  'instructor:read': { ...grant(STAFF), instructor: 'own' },
  'instructor:manage': grant(MGMT),
  'leave:read': { ...grant(STAFF), instructor: 'own' },
  'leave:request': { instructor: 'own' },
  'leave:decide': grant(MGMT),

  // progress & assessments
  'progress:read': { ...grant(STAFF), instructor: 'any', learner: 'own', guardian: 'linked' },
  'practice_test:read': { ...grant(STAFF), instructor: 'any', learner: 'own', guardian: 'linked' },
  'practice_test:take': { learner: 'own' },
  'question_bank:manage': grant(MGMT),

  // licensing
  'licence:read': { ...grant(STAFF), instructor: 'any', learner: 'own', guardian: 'linked' },
  'licence:write': grant(STAFF),

  // fleet
  'fleet:read': grant(STAFF),
  'fleet:write': grant(STAFF),
  'fleet:report_breakdown': { ...grant(STAFF), instructor: 'any' },
  'fleet:log_fuel': { ...grant(STAFF), instructor: 'any' },
  'fine:read': { ...grant(STAFF), instructor: 'own' },
  'fine:write': grant(STAFF),

  // billing & payroll
  'invoice:read': { ...grant(STAFF), learner: 'own', guardian: 'linked' },
  'invoice:write': grant(STAFF),
  'payment:record': grant(STAFF),
  'payment:make': { learner: 'own', guardian: 'linked' },
  'payroll:manage': grant(MGMT),
  'payroll:read': { ...grant(MGMT), instructor: 'own' },

  // insights
  'report:view': grant(MGMT),
  'report:share': grant(MGMT),

  // administration
  'user:manage': grant(MGMT),
  'settings:manage': grant(MGMT),
  'review:read': grant(MGMT),
  'review:write': { learner: 'own' },

  // everyone
  'notification:read': {
    ...grant(['owner', 'manager', 'office_staff', 'instructor', 'learner', 'guardian'], 'own'),
  },
  'search:use': grant(STAFF),
} as const satisfies Matrix;

export type Permission = keyof typeof PERMISSION_MATRIX;

const SCOPE_RANK: Record<PermissionScope, number> = { own: 1, linked: 2, any: 3 };

/** Widest scope the given roles have for a permission, or null if none. */
export function permissionScope(
  roles: readonly UserRole[],
  permission: Permission,
): PermissionScope | null {
  const row = PERMISSION_MATRIX[permission] as Partial<Record<UserRole, PermissionScope>>;
  let best: PermissionScope | null = null;
  for (const role of roles) {
    const scope = row[role];
    if (scope && (best === null || SCOPE_RANK[scope] > SCOPE_RANK[best])) best = scope;
  }
  return best;
}

export function can(roles: readonly UserRole[], permission: Permission): boolean {
  return permissionScope(roles, permission) !== null;
}

/** Permissions of a platform admin (the SaaS operator). Separate from school roles. */
export const PLATFORM_PERMISSIONS = [
  'tenants:read',
  'tenants:write',
  'plans:read',
  'plans:write',
  'audit:read',
] as const;
export type PlatformPermission = (typeof PLATFORM_PERMISSIONS)[number];
