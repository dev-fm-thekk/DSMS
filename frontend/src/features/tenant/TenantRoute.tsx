import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import type { TenantMe } from '@dsms/shared';
import { api } from '@/lib/api';
import { switchSchool } from '@/lib/auth';
import { experienceFor } from '@/lib/permissions';
import { useSession } from '@/lib/session';
import { ErrorState, Spinner } from '@/components/ui';
import { MobileLayout, StaffLayout } from '@/app/layouts';
import { buildTenantContext, TenantContext } from './TenantContext';
import { SuspendedNotice } from './Banners';

const HEX = /^#[0-9a-f]{6}$/i;

/** Gives the page its school's colour (and the browser bar its theme colour) while that school is open. */
function useBrand(colour: string | null | undefined) {
  useEffect(() => {
    if (!colour || !HEX.test(colour)) return;
    const root = document.documentElement;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const before = meta?.content;
    root.style.setProperty('--brand', colour);
    if (meta) meta.content = colour;
    return () => {
      root.style.removeProperty('--brand');
      if (meta && before) meta.content = before;
    };
  }, [colour]);
}

/**
 * Everything under /t/:slug. Makes sure the session is for THIS school (switching if the address names another one the
 * person belongs to), loads who they are there, and puts them in the right app: staff desk, instructor, learner or parent.
 */
export function TenantRoute() {
  const { slug = '' } = useParams();
  const tenant = useSession((s) => s.tenant);
  const isPlatformAdmin = useSession((s) => s.user?.isPlatformAdmin);
  const ready = tenant?.slug === slug;
  const [noAccess, setNoAccess] = useState(false);

  useEffect(() => {
    if (ready) return;
    let alive = true;
    setNoAccess(false);
    void switchSchool(slug).then((ok) => alive && !ok && setNoAccess(true));
    return () => {
      alive = false;
    };
  }, [slug, ready]);

  const me = useQuery({
    queryKey: [slug, 'me'],
    queryFn: () => api.get<TenantMe>(`/t/${slug}/me`),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
  useBrand(me.data?.tenant.profile?.brandColour);
  const ctx = useMemo(
    () => (me.data ? buildTenantContext(slug, me.data, experienceFor(me.data.roles)) : null),
    [me.data, slug],
  );

  if (noAccess)
    return (
      <div className="mx-auto max-w-md p-6">
        <ErrorState
          message={
            isPlatformAdmin
              ? 'Platform admins do not sign in to a school they are not a member of. Manage this school from the platform area.'
              : 'You do not have access to this school.'
          }
        />
        <p className="mt-3 flex justify-center gap-4 text-center text-sm">
          {isPlatformAdmin && (
            <Link
              to="/platform"
              className="font-medium text-brand underline-offset-4 hover:underline"
            >
              Go to the platform area
            </Link>
          )}
          <Link to="/schools" className="text-brand underline-offset-4 hover:underline">
            Choose another school
          </Link>
        </p>
      </div>
    );
  if (!ready || me.isPending) return <Spinner label="Opening your school" />;
  if (me.isError || !ctx)
    return (
      <div className="p-6">
        <ErrorState message="Could not open this school." onRetry={() => void me.refetch()} />
      </div>
    );
  if (ctx.me.tenant.status === 'suspended' || ctx.me.tenant.status === 'cancelled')
    return <SuspendedNotice name={ctx.me.tenant.name} status={ctx.me.tenant.status} />;

  const Layout = ctx.experience === 'staff' ? StaffLayout : MobileLayout;
  return (
    <TenantContext.Provider value={ctx}>
      <Layout>
        <Outlet />
      </Layout>
    </TenantContext.Provider>
  );
}
