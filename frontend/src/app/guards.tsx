import { Navigate, Outlet, useLocation } from 'react-router';
import { Spinner } from '@/components/ui';
import { useTenant } from '@/features/tenant/TenantContext';
import { useSession } from '@/lib/session';
import { lastSlug } from '@/lib/session';
import { openSchool } from '@/lib/auth';
import { useEffect, useState, type ReactNode } from 'react';

/** Only signed-in people get past; everyone else goes to the sign-in screen and comes back afterwards. */
export function RequireAuth() {
  const status = useSession((s) => s.status);
  const location = useLocation();
  if (status === 'booting') return <Spinner label="Starting" />;
  if (status === 'anonymous')
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const isAdmin = useSession((s) => s.user?.isPlatformAdmin);
  return isAdmin ? <>{children}</> : <Navigate to="/" replace />;
}

/** A page inside a school that needs a permission. Without it the person goes back to their home screen. */
export function RequirePermission({
  permission,
  children,
}: {
  permission: string;
  children: ReactNode;
}) {
  const { can, slug } = useTenant();
  return can(permission) ? <>{children}</> : <Navigate to={`/t/${slug}`} replace />;
}

/**
 * "/": send the person where they belong. The school they used last, the only school they have, the picker if there
 * are several, or the platform area for an operator with no school of their own.
 */
export function RootRedirect() {
  const { status, tenant, memberships, user } = useSession();
  const [failed, setFailed] = useState(false);
  const only = memberships.length === 1 ? memberships[0]! : null;
  const remembered = memberships.find((m) => m.slug === lastSlug());

  useEffect(() => {
    // signed in with an identity token only, and one obvious school: open it
    if (status === 'signed_in' && !tenant && (only ?? remembered)) {
      void openSchool((only ?? remembered)!.slug).catch(() => setFailed(true));
    }
  }, [status, tenant, only, remembered]);

  if (status === 'booting') return <Spinner label="Starting" />;
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  if (tenant) return <Navigate to={`/t/${tenant.slug}`} replace />;
  if (failed) return <Navigate to="/schools" replace />;
  if (only ?? remembered) return <Spinner label="Opening your school" />;
  if (memberships.length === 0 && user?.isPlatformAdmin) return <Navigate to="/platform" replace />;
  return <Navigate to="/schools" replace />;
}
