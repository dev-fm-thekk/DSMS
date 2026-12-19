import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { DataTable } from '@/components/DataTable';
import { Card, ErrorState, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, humanize } from '@/lib/format';

interface Report {
  report: string;
  from: string;
  to: string;
  columns: string[];
  rows: string[][];
}

/** An expiring link the owner sends an accountant: the report, with downloads. No sign-in. */
export function SharedReportPage() {
  const { slug = '', token = '' } = useParams();
  const base = `/public/schools/${slug}/reports/${token}`;
  const q = useQuery({
    queryKey: ['shared-report', slug, token],
    queryFn: () => api.get<Report>(base),
    retry: false,
  });
  if (q.isPending) return <Spinner />;
  if (q.isError)
    return (
      <div className="p-6">
        <ErrorState message="This link has expired or is not valid. Ask the school for a new one." />
      </div>
    );
  const r = q.data;
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4">
      <h1 className="mt-4 text-xl font-semibold">{humanize(r.report)} report</h1>
      <p className="text-sm text-slate-600">
        {formatDate(r.from)} to {formatDate(r.to)} · read only
      </p>
      <p className="flex gap-3 text-sm">
        <a className="text-brand underline" href={`/api/v1${base}?format=csv`}>
          Download CSV
        </a>
        <a
          className="text-brand underline"
          href={`/api/v1${base}?format=pdf`}
          target="_blank"
          rel="noreferrer"
        >
          Open PDF
        </a>
      </p>
      <Card className="p-0">
        <DataTable
          rows={r.rows.map((row, i) => ({ i, row }))}
          rowKey={(x) => String(x.i)}
          empty="Nothing in this period."
          columns={r.columns.map((c, idx) => ({
            header: c,
            cell: (x: { i: number; row: string[] }) =>
              c === 'Type' ? humanize(x.row[idx] ?? '') : x.row[idx],
            align: /\(Rs\)/.test(c) ? ('right' as const) : undefined,
          }))}
        />
      </Card>
    </main>
  );
}
