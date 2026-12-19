import type { PermissionScope, UserRole } from '@dsms/shared';
import type { TenantInfo } from '@/core/context/request-context';

export interface AuthInfo {
  userId: string;
  /** tenant the token is scoped to (absent right after login, before a school is selected) */
  tenantId?: string;
  roles: UserRole[];
  isPlatformAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthInfo;
      tenant?: TenantInfo;
      scope?: PermissionScope;
      /** parsed + validated input, set by validate() */
      valid: { body?: unknown; query?: unknown; params?: unknown };
    }
  }
}
