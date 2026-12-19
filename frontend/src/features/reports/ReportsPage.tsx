import { Download, Link2 } from 'lucide-react';
import { useState } from 'react';
import { businessDate } from '@dsms/shared';
import { Async } from '@/components/Async';
import { DataTable } from '@/components/DataTable';
import { SelectField, TextField } from '@/components/forms';
import { Button, PageHeader } from '@/components/ui';
import { school } from '@/lib/api';
import { useSchoolAction } from '@/lib/hooks';
import { humanize } from '@/lib/format';
import { openPdf } from '@/lib/pdf';
import { toast } from '@/lib/toast';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Report {
  report: string;
  from: string;
  to: string;
  columns: string[];
  rows: string[][];
}
const NAMES: [string, string][] = [
  ['revenue', 'Revenue and GST'],
  ['payments', 'Payments received'],
  ['dues', 'Who owes'],
];

const monthStart = (d: string) => `${d.slice(0, 8)}01`;

export function ReportsPage() {
  const { slug, timezone, me } = useTenant();
  const today = businessDate(new Date(), timezone);
  const [report, setReport] = useState('revenue');
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(today);
  const q = useSchoolQuery<Report>(['report', report, from, to], `/reports/${report}`, {
    from,
    to,
  });
  const share = useSchoolAction<{ url?: string; path?: string; token?: string }>();
  const canShare =
    (me.tenant.features as Record<string, boolean> | undefined)?.report_sharing !== false;

  async function csv() {
    try {
      const url = await school(slug).fileUrl(`/reports/${report}`, { from, to, format: 'csv' });
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report}-${from}-to-${to}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      toast.fail('Could not download the file.');
    }
  }

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="For your accountant: download, print, or send a link that expires"
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <SelectField label="Report" value={report} onChange={setReport}>
          {NAMES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <TextField label="From" type="date" value={from} onChange={setFrom} />
        <TextField label="To" type="date" value={to} onChange={setTo} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => void csv()}>
          <Download className="size-4" aria-hidden /> Spreadsheet (CSV)
        </Button>
        <Button
          variant="secondary"
          onClick={() => void openPdf(slug, `/reports/${report}?from=${from}&to=${to}&format=pdf`)}
        >
          PDF
        </Button>
        {canShare && (
          <Button
            variant="secondary"
            loading={share.isPending}
            onClick={() =>
              share.mutate(
                { path: '/reports/share', body: { report, from, to, ttlHours: 72 } },
                {
                  onSuccess: (r) => {
                    const token = (r.url ?? '').split('/').pop();
                    const link = `${window.location.origin}/r/${slug}/${token}`;
                    void navigator.clipboard?.writeText(link).catch(() => undefined);
                    toast.ok('Link copied. It works for 3 days and needs no sign-in.');
                  },
                },
              )
            }
          >
            <Link2 className="size-4" aria-hidden /> Share link (3 days)
          </Button>
        )}
      </div>
      <Async query={q}>
        {(r) => (
          <DataTable
            rows={r.rows.map((row, i) => ({ i, row }))}
            rowKey={(x) => String(x.i)}
            empty="Nothing in this period."
            columns={r.columns.map((c, idx) => ({
              header: c,
              cell: (x: { i: number; row: string[] }) =>
                c === 'Type' ? humanize(x.row[idx] ?? '') : x.row[idx],
              align: idx > 1 || /\(Rs\)/.test(c) ? ('right' as const) : undefined,
            }))}
          />
        )}
      </Async>
    </>
  );
}
