import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable } from '@/components/DataTable';
import { Select } from '@/components/forms';
import { Button, ErrorState, MoneyText, PageHeader, Spinner, StatusBadge } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useSchoolList } from '@/lib/hooks';
import { errorText } from '@/lib/query';
import { useTenant } from '@/features/tenant/TenantContext';

interface Row {
  id: string;
  code: string;
  status: string;
  learner: { id: string; fullName: string };
  course: { name: string };
  netPricePaise: number;
  enrolledAt: string | null;
  createdAt: string;
}

export function EnrollmentsPage() {
  const { slug, can } = useTenant();
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const list = useSchoolList<Row>(['enrollments'], '/enrollments', {
    status: status || undefined,
    limit: 25,
  });
  return (
    <>
      <PageHeader
        title="Enrollments"
        actions={
          can('enrollment:write') && (
            <Button onClick={() => void navigate(`/t/${slug}/enrollments/new`)}>
              <Plus className="size-4" aria-hidden /> New enrollment
            </Button>
          )
        }
      />
      <Select
        aria-label="Status"
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="mb-3 w-48"
      >
        <option value="">All statuses</option>
        {['draft', 'active', 'on_hold', 'completed', 'cancelled'].map((s) => (
          <option key={s} value={s}>
            {s.replace('_', ' ')}
          </option>
        ))}
      </Select>
      {list.query.isPending ? (
        <Spinner />
      ) : list.query.isError ? (
        <ErrorState message={errorText(list.query.error)} />
      ) : (
        <>
          <DataTable
            rows={list.rows}
            rowKey={(e) => e.id}
            empty="No enrollments yet."
            onRowClick={(e) => void navigate(`/t/${slug}/enrollments/${e.id}`)}
            columns={[
              { header: 'Enrollment', cell: (e) => <span className="font-medium">{e.code}</span> },
              { header: 'Learner', cell: (e) => e.learner.fullName },
              { header: 'Course', cell: (e) => e.course.name },
              { header: 'Status', cell: (e) => <StatusBadge status={e.status} /> },
              {
                header: 'Price',
                cell: (e) => <MoneyText paise={e.netPricePaise} />,
                align: 'right',
              },
              { header: 'Started', cell: (e) => (e.enrolledAt ? formatDate(e.enrolledAt) : '') },
            ]}
          />
          {list.hasMore && (
            <div className="mt-3 text-center">
              <Button variant="secondary" loading={list.loadingMore} onClick={list.more}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </>
  );
}
