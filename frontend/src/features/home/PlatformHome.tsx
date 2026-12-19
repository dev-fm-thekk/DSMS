import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { PageHeader, StatusBadge } from '@/components/ui';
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
  const q = useQuery({ queryKey: ['platform', 'tenants'], queryFn: () => api.get<{ data: School[] }>('/platform/tenants', { limit: 100 }) });
  return (
    <>
      <PageHeader title="Schools" subtitle="Every school on the platform, with what it uses against its plan" />
      <Async query={q}>
        {(r) => (
          <DataTable
            rows={r.data}
            rowKey={(s) => s.id}
            empty="No schools yet."
            columns={[
              { header: 'School', cell: (s) => <span><span className="font-medium">{s.name}</span><span className="block text-xs text-slate-500">/{s.slug}</span></span> },
              { header: 'Status', cell: (s) => <StatusBadge status={s.status} /> },
              { header: 'Plan', cell: (s) => s.plan_name },
              { header: 'Cars', cell: (s) => usage(s.vehicles, s.max_vehicles), align: 'right' },
              { header: 'Instructors', cell: (s) => usage(s.instructors, s.max_instructors), align: 'right' },
              { header: 'Learners', cell: (s) => usage(s.active_learners, s.max_active_learners), align: 'right' },
              { header: 'Trial ends', cell: (s) => (s.trial_ends_at ? formatDate(s.trial_ends_at) : '') },
              { header: '', cell: (s) => <Link className="text-brand underline" to={`/t/${s.slug}`}>Open</Link> },
            ]}
          />
        )}
      </Async>
    </>
  );
}
