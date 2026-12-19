import type { UserRole } from '@dsms/shared';

export type Experience = 'staff' | 'instructor' | 'learner' | 'guardian';

/** Which app a person sees inside a school: the highest-ranking role decides. */
export function experienceFor(roles: readonly UserRole[]): Experience {
  if (roles.some((r) => r === 'owner' || r === 'manager' || r === 'office_staff')) return 'staff';
  if (roles.includes('instructor')) return 'instructor';
  if (roles.includes('learner')) return 'learner';
  return 'guardian';
}

export type PermissionMap = Record<string, 'any' | 'linked' | 'own'>;
export const can = (permissions: PermissionMap | undefined, permission: string): boolean =>
  !!permissions?.[permission];
