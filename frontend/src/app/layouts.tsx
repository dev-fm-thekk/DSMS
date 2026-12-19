import { clsx } from 'clsx';
import { LogOut, Menu, Search, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '@/lib/session';
import { logout } from '@/lib/auth';
import { CommandSearch } from '@/features/search/CommandSearch';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { PlanBanner } from '@/features/tenant/Banners';
import { useTenant } from '@/features/tenant/TenantContext';
import { MOBILE_TABS, STAFF_NAV, type NavItem } from './nav';
import type { Experience } from '@/lib/permissions';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
    isActive ? 'bg-brand/10 text-brand' : 'text-slate-700 hover:bg-slate-100',
  );

function SchoolName() {
  const { me, slug } = useTenant();
  return (
    <Link to={`/t/${slug}`} className="truncate text-base font-semibold text-slate-900">
      {me.tenant.profile?.displayName ?? me.tenant.name}
    </Link>
  );
}

/** The office desk: a side menu of what this person may use, a search box, and the school's plan notices. */
export function StaffLayout({ children }: { children: ReactNode }) {
  const { slug, can, me } = useTenant();
  const user = useSession((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const items = STAFF_NAV.filter((i) => !i.needs || can(i.needs));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const nav = (
    <nav aria-label="Main" className="flex flex-col gap-1 p-3">
      {items.map((i) => (
        <NavLink
          key={i.to}
          to={`/t/${slug}/${i.to}`}
          end={i.end}
          className={linkClass}
          onClick={() => setMenuOpen(false)}
        >
          <i.icon className="size-5 shrink-0" aria-hidden />
          {i.label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-4">
          <SchoolName />
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
      </aside>

      {menuOpen && (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
        >
          <button
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 overflow-y-auto bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <SchoolName />
              <button aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-white px-3 safe-top">
          <button
            aria-label="Open menu"
            className="rounded p-2 hover:bg-slate-100 md:hidden"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <button
            onClick={() => setSearchOpen(true)}
            className="flex min-h-10 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-left text-sm text-slate-500 hover:bg-slate-100 md:max-w-md"
          >
            <Search className="size-4" aria-hidden />
            <span className="flex-1">Find a learner</span>
            <kbd className="hidden rounded border border-slate-300 px-1.5 text-xs md:inline">
              Ctrl K
            </kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <Link
              to={`/t/${slug}/profile`}
              className="hidden rounded-lg px-2 py-1 text-right text-xs leading-tight text-slate-600 hover:bg-slate-100 sm:block"
            >
              <span className="block font-medium text-slate-800">{user?.fullName}</span>
              <span>{me.roles.join(', ').replaceAll('_', ' ')}</span>
            </Link>
            <button
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              onClick={() => void logout()}
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </header>
        <PlanBanner />
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">{children}</main>
      </div>
      <CommandSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/** The phone app: a bar on top with the school's name and a row of tabs at the bottom. */
export function MobileLayout({ children }: { children: ReactNode }) {
  const { slug, experience } = useTenant();
  const tabs: NavItem[] = MOBILE_TABS[experience as Exclude<Experience, 'staff'>] ?? [];
  return (
    <div className="mx-auto flex min-h-screen max-w-xl flex-col bg-slate-50">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 safe-top">
        <SchoolName />
        <NotificationBell />
      </header>
      <main className="flex-1 p-4 pb-24">{children}</main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-xl border-t border-slate-200 bg-white safe-bottom"
      >
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={`/t/${slug}/${t.to}`}
            end={t.end}
            className={({ isActive }) =>
              clsx(
                'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                isActive ? 'text-brand' : 'text-slate-500',
              )
            }
          >
            <t.icon className="size-5" aria-hidden />
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** The platform operator's own area (not inside any school). */
export function PlatformLayout() {
  const user = useSession((s) => s.user);
  return (
    <div className="min-h-screen">
      <header className="flex h-14 items-center gap-4 border-b border-slate-200 bg-slate-900 px-4 text-white">
        <Link to="/platform" className="font-semibold">
          Platform admin
        </Link>
        <Link to="/schools" className="text-sm text-slate-300 hover:text-white">
          My schools
        </Link>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-slate-300 sm:inline">{user?.fullName}</span>
          <button
            aria-label="Sign out"
            className="rounded p-2 hover:bg-slate-700"
            onClick={() => void logout()}
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
