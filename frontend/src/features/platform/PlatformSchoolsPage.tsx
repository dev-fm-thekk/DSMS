import { useMutation } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { Select } from '@/components/forms';
import { Button, Input, PageHeader, Stat, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { errorText, queryClient } from '@/lib/query';
import { toast } from '@/lib/toast';
import { CreateSchoolDialog } from './CreateSchoolDialog';
import { SuspendDialog } from './SuspendDialog';
import { UsageBar, TrialEnds } from './parts';
import { daysUntil, STATUSES, useSchools, type School } from './platform';

type Sort = 'newest' | 'name' | 'trial' | 'learners';

/** The platform operator's list of schools: how many, how they are doing, and what each uses against its plan. */
export function PlatformSchoolsPage() {
  const q = useSchools();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [plan, setPlan] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [creating, setCreating] = useState(false);
  const [suspending, setSuspending] = useState<School | null>(null);

  const act = useMutation({
    mutationFn: (a: { id: string; path: string; body?: object }) =>
      api.post(`/platform/tenants/${a.id}/${a.path}`, a.body ?? {}),
    onSuccess: async () => {
      toast.ok('Done');
      await queryClient.invalidateQueries({ queryKey: ['platform'] });
    },
    onError: (e) => toast.fail(errorText(e)),
  });

  return (
    <>
      <PageHeader
        title="Schools"
        subtitle="Every school on the platform, with what it uses against its plan"
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> New school
          </Button>
        }
      />
      <Async query={q}>
        {(schools) => {
          const count = (s: string) => schools.filter((x) => x.status === s).length;
          const endingSoon = schools.filter(
            (x) => x.status === 'trialing' && x.trial_ends_at && daysUntil(x.trial_ends_at) <= 7,
          ).length;
          const attention = count('suspended') + count('past_due');
          const plans = [...new Map(schools.map((s) => [s.plan_code, s.plan_name])).entries()];

          const needle = text.trim().toLowerCase();
          const shown = schools
            .filter(
              (s) =>
                (!status || s.status === status) &&
                (!plan || s.plan_code === plan) &&
                (!needle ||
                  s.name.toLowerCase().includes(needle) ||
                  s.slug.toLowerCase().includes(needle)),
            )
            .sort((a, b) => {
              if (sort === 'name') return a.name.localeCompare(b.name);
              if (sort === 'learners') return (b.active_learners ?? 0) - (a.active_learners ?? 0);
              if (sort === 'trial') {
                const at = a.trial_ends_at ? Date.parse(a.trial_ends_at) : Infinity;
                const bt = b.trial_ends_at ? Date.parse(b.trial_ends_at) : Infinity;
                return at - bt;
              }
              return b.created_at.localeCompare(a.created_at);
            });
          const filtering = !!(text || status || plan);

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat
                  label="Schools"
                  value={schools.length}
                  hint={`${count('cancelled')} closed`}
                />
                <Stat label="Active" value={count('active')} tone="good" hint="paying" />
                <Stat
                  label="On trial"
                  value={count('trialing')}
                  hint={endingSoon ? `${endingSoon} ending within 7 days` : 'none ending soon'}
                />
                <Stat
                  label="Need attention"
                  value={attention}
                  tone={attention ? 'bad' : undefined}
                  hint={`${count('suspended')} suspended, ${count('past_due')} overdue`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-52 flex-1 sm:max-w-xs">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                    aria-hidden
                  />
                  <Input
                    aria-label="Search schools"
                    placeholder="Search name or address"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select
                  aria-label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-44"
                >
                  <option value="">All statuses</option>
                  {STATUSES.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="w-40"
                >
                  <option value="">All plans</option>
                  {plans.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Sort by"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="w-44"
                >
                  <option value="newest">Newest first</option>
                  <option value="name">Name</option>
                  <option value="trial">Trial ending soonest</option>
                  <option value="learners">Most learners</option>
                </Select>
                {filtering && (
                  <button
                    type="button"
                    onClick={() => {
                      setText('');
                      setStatus('');
                      setPlan('');
                    }}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="size-4" aria-hidden /> Clear
                  </button>
                )}
                <span className="ml-auto text-sm text-slate-500" aria-live="polite">
                  {filtering ? `${shown.length} of ${schools.length}` : `${schools.length} total`}
                </span>
              </div>

              <DataTable
                rows={shown}
                rowKey={(s) => s.id}
                empty={filtering ? 'No school matches these filters.' : 'No schools yet.'}
                columns={[
                  {
                    header: 'School',
                    cell: (s) => (
                      <span>
                        <Link
                          to={`/platform/schools/${s.id}`}
                          className="font-medium hover:text-brand hover:underline"
                        >
                          {s.name}
                        </Link>
                        <span className="block text-xs text-slate-500">
                          /{s.slug} · joined {formatDate(s.created_at)}
                        </span>
                      </span>
                    ),
                  },
                  {
                    header: 'Status',
                    cell: (s) => (
                      <span>
                        <StatusBadge status={s.status} />
                        {s.status === 'suspended' && s.suspended_reason && (
                          <span
                            className="mt-1 block max-w-40 truncate text-xs text-slate-500"
                            title={s.suspended_reason}
                          >
                            {s.suspended_reason}
                          </span>
                        )}
                      </span>
                    ),
                  },
                  { header: 'Plan', cell: (s) => s.plan_name },
                  {
                    header: 'Cars',
                    cell: (s) => <UsageBar used={s.vehicles} max={s.max_vehicles} />,
                    align: 'right',
                  },
                  {
                    header: 'Instructors',
                    cell: (s) => <UsageBar used={s.instructors} max={s.max_instructors} />,
                    align: 'right',
                  },
                  {
                    header: 'Learners',
                    cell: (s) => <UsageBar used={s.active_learners} max={s.max_active_learners} />,
                    align: 'right',
                  },
                  {
                    header: 'Trial ends',
                    cell: (s) =>
                      s.status === 'trialing' ? <TrialEnds iso={s.trial_ends_at} /> : '',
                  },
                  {
                    header: '',
                    cell: (s) => (
                      <span className="flex flex-wrap items-center justify-end gap-2">
                        <Link
                          className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium text-brand transition-colors hover:bg-brand/5"
                          to={`/platform/schools/${s.id}`}
                        >
                          Details
                        </Link>
                        {s.status === 'suspended' ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => act.mutate({ id: s.id, path: 'reactivate' })}
                          >
                            Reactivate
                          </Button>
                        ) : (
                          <>
                            {s.status === 'trialing' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  act.mutate({
                                    id: s.id,
                                    path: 'status',
                                    body: { status: 'active', reason: 'Subscription paid' },
                                  })
                                }
                              >
                                Mark as paying
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSuspending(s);
                              }}
                            >
                              Suspend
                            </Button>
                          </>
                        )}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
          );
        }}
      </Async>

      {creating && <CreateSchoolDialog onClose={() => setCreating(false)} />}

      {suspending && <SuspendDialog school={suspending} onClose={() => setSuspending(null)} />}
    </>
  );
}
