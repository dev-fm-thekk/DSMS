import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { Button, Modal, PageHeader, StatusBadge } from '@/components/ui';
import { TextField } from '@/components/forms';
import { queryClient, errorText } from '@/lib/query';
import { toast } from '@/lib/toast';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

interface School {
  id: string;
  slug: string;
  name: string;
  status: string;
  plan_name: string;
  trial_ends_at: string | null;
  vehicles: number;
  instructors: number;
  active_learners: number;
  max_vehicles: number | null;
  max_instructors: number | null;
  max_active_learners: number | null;
}

const usage = (used: number, max: number | null) => (max === null ? `${used}` : `${used} / ${max}`);

/** The platform operator's list of schools with what each uses against its plan. */
export function PlatformHome() {
  const [suspending, setSuspending] = useState<School | null>(null);
  const [reason, setReason] = useState('');
  const act = useMutation({
    mutationFn: (a: { id: string; path: string; body?: object }) =>
      api.post(`/platform/tenants/${a.id}/${a.path}`, a.body ?? {}),
    onSuccess: async () => {
      toast.ok('Done');
      setSuspending(null);
      await queryClient.invalidateQueries({ queryKey: ['platform', 'tenants'] });
    },
    onError: (e) => toast.fail(errorText(e)),
  });
  const q = useQuery({
    queryKey: ['platform', 'tenants'],
    queryFn: () => api.get<{ data: School[] }>('/platform/tenants', { limit: 100 }),
  });
  return (
    <>
      <PageHeader
        title="Schools"
        subtitle="Every school on the platform, with what it uses against its plan"
      />
      <Async query={q}>
        {(r) => (
          <DataTable
            rows={r.data}
            rowKey={(s) => s.id}
            empty="No schools yet."
            columns={[
              {
                header: 'School',
                cell: (s) => (
                  <span>
                    <span className="font-medium">{s.name}</span>
                    <span className="block text-xs text-slate-500">/{s.slug}</span>
                  </span>
                ),
              },
              { header: 'Status', cell: (s) => <StatusBadge status={s.status} /> },
              { header: 'Plan', cell: (s) => s.plan_name },
              { header: 'Cars', cell: (s) => usage(s.vehicles, s.max_vehicles), align: 'right' },
              {
                header: 'Instructors',
                cell: (s) => usage(s.instructors, s.max_instructors),
                align: 'right',
              },
              {
                header: 'Learners',
                cell: (s) => usage(s.active_learners, s.max_active_learners),
                align: 'right',
              },
              {
                header: 'Trial ends',
                cell: (s) => (s.trial_ends_at ? formatDate(s.trial_ends_at) : ''),
              },
              {
                header: '',
                cell: (s) => (
                  <span className="flex flex-wrap items-center justify-end gap-2">
                    <Link
                      className="inline-flex min-h-9 items-center rounded-lg px-3 text-sm font-medium text-brand transition-colors hover:bg-brand/5"
                      to={`/t/${s.slug}`}
                    >
                      Open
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
                            setReason('');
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
        )}
      </Async>
      <Modal
        open={!!suspending}
        onClose={() => setSuspending(null)}
        title={`Suspend ${suspending?.name ?? ''}`}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (suspending) act.mutate({ id: suspending.id, path: 'suspend', body: { reason } });
          }}
        >
          <p className="text-sm text-slate-600">
            Nobody at this school can sign in until you reactivate it. Their data is kept.
          </p>
          <TextField label="Reason" required minLength={3} value={reason} onChange={setReason} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSuspending(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={act.isPending}>
              Suspend
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
