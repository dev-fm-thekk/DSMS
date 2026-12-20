import { clsx } from 'clsx';
import { ChevronsLeft, LogOut, Menu, Search, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Avatar, LogoMark } from '@/components/art';
import { useSession } from '@/lib/session';
import { logout } from '@/lib/auth';
import { CommandSearch } from '@/features/search/CommandSearch';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { PlanBanner } from '@/features/tenant/Banners';
import { useTenant } from '@/features/tenant/TenantContext';
import { MOBILE_TABS, STAFF_NAV, type NavItem } from './nav';
import type { Experience } from '@/lib/permissions';

const COLLAPSE_KEY = 'dsms.sidebar-collapsed';

/** A side-menu link: a bar on the left marks where you are, the icon nudges on hover. */
const linkClass =
  (collapsed: boolean) =>
  ({ isActive }: { isActive: boolean }) =>
    clsx(
      'group relative flex items-center gap-3 rounded-lg py-2 text-sm font-medium transition-colors duration-150',
      collapsed ? 'justify-center px-2' : 'px-3',
      isActive
        ? 'bg-slate-100 text-slate-900 before:absolute before:inset-y-1.5 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-brand'
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
    );

function SchoolName({ compact }: { compact?: boolean }) {
  const { me, slug } = useTenant();
  const name = me.tenant.profile?.displayName ?? me.tenant.name;
  return (
    <Link to={`/t/${slug}`} className="flex min-w-0 items-center gap-2.5" title={name}>
      <Avatar name={name} className="size-8 text-sm" />
      {!compact && (
        <span className="truncate text-[15px] font-semibold text-slate-900">{name}</span>
      )}
      {compact && <span className="sr-only">{name}</span>}
    </Link>
  );
}

/** Two letters for the person's chip. */
const initials = (name: string | undefined): string =>
  (name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';

/** The office desk: a side menu of what this person may use, a search box, and the school's plan notices. */
export function StaffLayout({ children }: { children: ReactNode }) {
  const { slug, can, me } = useTenant();
  const user = useSession((s) => s.user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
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

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* private mode: the choice just lasts until the page closes */
      }
      return !c;
    });

  const nav = (compact: boolean) => (
    <nav aria-label="Main" className="flex flex-col gap-0.5 p-3">
      {items.map((i) => (
        <NavLink
          key={i.to}
          to={`/t/${slug}${i.to ? `/${i.to}` : ''}`}
          end={i.end}
          className={linkClass(compact)}
          title={compact ? i.label : undefined}
          onClick={() => setMenuOpen(false)}
        >
          <i.icon
            className="size-5 shrink-0 transition-transform duration-150 group-hover:scale-110"
            aria-hidden
          />
          <span className={clsx(compact && 'sr-only')}>{i.label}</span>
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <aside
        className={clsx(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out md:flex',
          collapsed ? 'w-[68px]' : 'w-60',
        )}
      >
        <div
          className={clsx(
            'flex h-14 items-center border-b border-slate-200',
            collapsed ? 'justify-center px-2' : 'px-4',
          )}
        >
          <SchoolName compact={collapsed} />
        </div>
        <div className="flex-1 overflow-y-auto">{nav(collapsed)}</div>
        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand the menu' : 'Collapse the menu'}
            title={collapsed ? 'Expand the menu' : 'Collapse the menu'}
            className={clsx(
              'group flex min-h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900',
              collapsed && 'justify-center px-2',
            )}
          >
            <ChevronsLeft
              className={clsx(
                'size-5 shrink-0 transition-transform duration-200',
                collapsed && 'rotate-180',
              )}
              aria-hidden
            />
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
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
            className="anim-fade absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="anim-slide-right absolute inset-y-0 left-0 w-64 overflow-y-auto border-r border-slate-200 bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <SchoolName />
              <button
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                onClick={() => setMenuOpen(false)}
              >
                <X className="size-5" />
              </button>
            </div>
            {nav(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-top sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/85 px-3 backdrop-blur">
          <button
            aria-label="Open menu"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <button
            onClick={() => setSearchOpen(true)}
            className="group flex min-h-10 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-left text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-white md:max-w-md"
          >
            <Search
              className="size-4 transition-transform duration-150 group-hover:scale-110"
              aria-hidden
            />
            <span className="flex-1">Find a learner</span>
            <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 text-xs text-slate-500 md:inline">
              Ctrl K
            </kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <Link
              to={`/t/${slug}/profile`}
              className="hidden items-center gap-2 rounded-lg px-2 py-1 text-right text-xs leading-tight text-slate-600 transition-colors hover:bg-slate-100 sm:flex"
            >
              <span
                aria-hidden
                className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
              >
                {initials(user?.fullName)}
              </span>
              <span>
                <span className="block font-medium text-slate-800">{user?.fullName}</span>
                <span>{me.roles.join(', ').replaceAll('_', ' ')}</span>
              </span>
            </Link>
            <button
              aria-label="Sign out"
              title="Sign out"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
              onClick={() => void logout()}
            >
              <LogOut className="size-5" />
            </button>
          </div>
        </header>
        <PlanBanner />
        <main className="page-in mx-auto w-full max-w-6xl flex-1 p-4 md:p-6">{children}</main>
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
      <header className="safe-top sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur">
        <SchoolName />
        <NotificationBell />
      </header>
      <main className="page-in flex-1 p-4 pb-24">{children}</main>
      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-xl border-t border-slate-200 bg-white/95 backdrop-blur"
      >
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={`/t/${slug}${t.to ? `/${t.to}` : ''}`}
            end={t.end}
            className={({ isActive }) =>
              clsx(
                'group relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors duration-150',
                isActive ? 'text-brand' : 'text-slate-500 active:text-slate-900',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden
                  className={clsx(
                    'absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-brand transition-all duration-200',
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0',
                  )}
                />
                <t.icon
                  className={clsx(
                    'size-5 transition-transform duration-200',
                    isActive ? '-translate-y-0.5 scale-110' : 'group-active:scale-90',
                  )}
                  aria-hidden
                />
                {t.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** The platform operator's own area (not inside any school). */
export function PlatformLayout() {
  const user = useSession((s) => s.user);
  const tab = ({ isActive }: { isActive: boolean }) =>
    clsx(
      '-mb-px flex h-14 items-center border-b-2 px-3 text-sm font-medium transition-colors duration-150',
      isActive
        ? 'border-brand text-slate-900'
        : 'border-transparent text-slate-500 hover:text-slate-900',
    );
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 bg-white/85 px-4 backdrop-blur">
        <Link to="/platform" className="mr-3 flex items-center gap-2 font-semibold text-slate-900">
          <LogoMark className="size-7" />
          <span className="hidden sm:inline">Platform admin</span>
        </Link>
        <nav aria-label="Platform" className="flex">
          <NavLink to="/platform" end className={tab}>
            Schools
          </NavLink>
          <NavLink to="/platform/plans" className={tab}>
            Plans
          </NavLink>
          <NavLink to="/platform/activity" className={tab}>
            Activity
          </NavLink>
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Link
            to="/schools"
            className="hidden rounded-lg px-2 py-1 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:block"
          >
            My schools
          </Link>
          <span className="hidden text-slate-600 md:inline">{user?.fullName}</span>
          <button
            aria-label="Sign out"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            onClick={() => void logout()}
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </header>
      <main className="page-in mx-auto max-w-6xl p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
