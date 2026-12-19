import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { createContext, useContext } from 'react';
import type { TenantMe } from '@dsms/shared';
import { school } from '@/lib/api';
import { can as hasPermission, type Experience } from '@/lib/permissions';

export interface TenantCtx {
  slug: string;
  me: TenantMe;
  experience: Experience;
  timezone: string;
  can(permission: string): boolean;
}

export const TenantContext = createContext<TenantCtx | null>(null);

export function useTenant(): TenantCtx {
  const ctx = useContext(TenantContext);
  if (!ctx) throw new Error('useTenant() was used outside a school route');
  return ctx;
}

export const buildTenantContext = (
  slug: string,
  me: TenantMe,
  experience: Experience,
): TenantCtx => ({
  slug,
  me,
  experience,
  timezone: me.tenant.profile?.timezone ?? 'Asia/Kolkata',
  can: (p) => hasPermission(me.permissions, p),
});

type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * Read from the current school. The query key starts with the school's address (so schools never share cached data),
 * and the path is relative to the school: `useSchoolQuery(['invoices'], '/invoices', { limit: 20 })`.
 */
export function useSchoolQuery<T>(
  key: readonly unknown[],
  path: string,
  query?: Query,
  opts: { enabled?: boolean } = {},
): UseQueryResult<T> {
  const { slug } = useTenant();
  return useQuery({
    queryKey: [slug, ...key, query ?? null],
    queryFn: ({ signal }) => school(slug).get<T>(path, query, signal),
    enabled: opts.enabled ?? true,
  });
}
