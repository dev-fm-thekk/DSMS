import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Avatar } from '@/components/art';
import { Card, ErrorState, PageHeader, StatusBadge } from '@/components/ui';
import { openSchool, switchSchool } from '@/lib/auth';
import { errorText } from '@/lib/query';
import { useSession } from '@/lib/session';
import { humanize } from '@/lib/format';

/** Shown after sign-in to someone who belongs to more than one school (or who wants to change school). */
export function SchoolPickerPage() {
  const { memberships, user, tenant } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  async function pick(slug: string) {
    setOpening(slug);
    setError(null);
    try {
      // an identity-only token chooses with select-tenant; one that already has a school moves with a refresh
      if (tenant) await switchSchool(slug);
      else await openSchool(slug);
      void navigate(`/t/${slug}`);
    } catch (e) {
      setError(errorText(e));
      setOpening(null);
    }
  }

  return (
    <div className="anim-fade-up mx-auto max-w-lg p-5 pt-12">
      <PageHeader
        title="Choose a school"
        subtitle={user ? `Signed in as ${user.fullName}` : undefined}
      />
      {error && <ErrorState message={error} />}
      {memberships.length === 0 && (
        <Card>
          <p className="text-sm text-slate-600">
            You do not belong to any school yet. Ask your school to invite you.
          </p>
        </Card>
      )}
      <ul className="space-y-2">
        {memberships.map((m) => (
          <li key={m.tenantId}>
            <button
              onClick={() => void pick(m.slug)}
              disabled={opening !== null}
              className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md active:translate-y-0 disabled:opacity-60"
            >
              <span className="flex min-w-0 items-center gap-3">
                <Avatar name={m.name} className="size-10 text-base" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{m.name}</span>
                  <span className="text-xs text-slate-500">{m.roles.map(humanize).join(', ')}</span>
                </span>
              </span>
              <span className="flex items-center gap-2">
                {m.status !== 'active' && <StatusBadge status={m.status} />}
                <ChevronRight
                  className="size-5 text-slate-400 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-slate-700"
                  aria-hidden
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {user?.isPlatformAdmin && (
        <p className="mt-4 text-sm">
          <Link to="/platform" className="text-brand underline">
            Open the platform admin area
          </Link>
        </p>
      )}
    </div>
  );
}
