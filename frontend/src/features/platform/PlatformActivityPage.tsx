import { useInfiniteQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Select } from '@/components/forms';
import { Button, EmptyState, ErrorState, PageHeader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { errorText } from '@/lib/query';
import { AuditItem } from './audit';
import { useSchools, type AuditRow } from './platform';

/** What platform admins do touches these three kinds of record; everything else is work done inside a school. */
const PLATFORM_TYPES = 'tenant,tenant_plan,plan';
const TYPES: [value: string, label: string][] = [
  [PLATFORM_TYPES, 'Platform changes'],
  ['tenant', 'School changes'],
  ['tenant_plan', 'Plan changes for a school'],
  ['plan', 'Plan definitions'],
  ['', 'Everything, including work inside schools'],
];

/** Everything platform admins did: school changes, plan changes, who did it, and when. */
export function PlatformActivityPage() {
  const schools = useSchools();
  const [params] = useSearchParams();
  // "All activity" on a school's page arrives here already filtered to that school
  const [tenantId, setTenantId] = useState(params.get('school') ?? '');
  const [type, setType] = useState(PLATFORM_TYPES);
  const q = useInfiniteQuery({
    queryKey: ['platform', 'audit', tenantId, type],
    queryFn: ({ pageParam }) =>
      api.get<{ data: AuditRow[]; nextCursor: string | null }>('/platform/audit', {
        limit: 30,
        cursor: pageParam ?? undefined,
        tenantId: tenantId || undefined,
        entityType: type || undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
  });
  const rows = q.data?.pages.flatMap((p) => p.data) ?? [];

  // group by day, newest first (the server already sorts)
  const days: { day: string; items: AuditRow[] }[] = [];
  for (const r of rows) {
    const day = formatDate(r.created_at);
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(r);
    else days.push({ day, items: [r] });
  }

  return (
    <>
      <PageHeader
        title="Activity"
        subtitle="New schools, status changes and plan changes, and who made them"
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select
          aria-label="School"
          value={tenantId}
          onChange={(e) => setTenantId(e.target.value)}
          className="w-56"
        >
          <option value="">All schools</option>
          {(schools.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Kind of change"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-60"
        >
          {TYPES.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      {q.isPending ? (
        <Spinner />
      ) : q.isError ? (
        <ErrorState message={errorText(q.error)} onRetry={() => void q.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Nothing recorded yet"
          hint="Plan changes, new schools and status changes appear here."
          art="inbox"
        />
      ) : (
        <div className="space-y-5">
          {days.map(({ day, items }) => (
            <section key={day} aria-label={day}>
              <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
                {day}
              </h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                {items.map((r) => (
                  <AuditItem key={r.id} r={r} />
                ))}
              </ul>
            </section>
          ))}
          {q.hasNextPage && (
            <div className="text-center">
              <Button
                variant="secondary"
                loading={q.isFetchingNextPage}
                onClick={() => void q.fetchNextPage()}
              >
                <ScrollText className="size-4" aria-hidden /> Load older
              </Button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
