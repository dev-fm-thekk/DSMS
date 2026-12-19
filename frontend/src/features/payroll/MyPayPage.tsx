import { useState } from 'react';
import { Async } from '@/components/Async';
import { Badge, Button, Card, EmptyState, MoneyText, PageHeader } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';
import { savePdf } from '@/lib/pdf';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Line {
  id: string;
  type: string;
  minutes: number | null;
  ratePerHourPaise: number | null;
  amountPaise: number;
  description: string | null;
}
interface Entry {
  id: string;
  minutesTaught: number;
  grossPaise: number;
  adjustmentsPaise: number;
  netPaise: number;
  paidAt: string | null;
  lines: Line[];
}
interface Period {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  entries: Entry[];
}

const hoursText = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? (m > 0 ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
};

/** An instructor's own pay, month by month. A month shows once the school has finalised it. */
export function MyPayPage() {
  const q = useSchoolQuery<{ data: Period[] }>(['payroll-me'], '/payroll/me');
  return (
    <>
      <PageHeader
        title="My pay"
        subtitle="Each month appears here once the school has finalised it"
      />
      <Async query={q}>
        {({ data }) => {
          const items = data.flatMap((p) => p.entries.map((e) => ({ p, e })));
          if (items.length === 0)
            return (
              <EmptyState
                title="Nothing to show yet"
                hint="Your pay for a month appears here after the school finalises it. Until then it is still being worked out."
              />
            );
          return (
            <ul className="space-y-3">
              {items.map(({ p, e }) => (
                <li key={e.id}>
                  <Month period={p} entry={e} />
                </li>
              ))}
            </ul>
          );
        }}
      </Async>
    </>
  );
}

function Month({ period, entry: e }: { period: Period; entry: Entry }) {
  const { slug } = useTenant();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">
            {formatDate(period.periodStart)} to {formatDate(period.periodEnd)}
          </p>
          <p className="text-xs text-slate-500">{hoursText(e.minutesTaught)} taught</p>
        </div>
        <div className="text-right">
          <MoneyText paise={e.netPaise} className="text-lg font-semibold" />
          <p className="mt-0.5">
            {e.paidAt ? (
              <Badge tone="good">Paid {formatDate(e.paidAt)}</Badge>
            ) : (
              <Badge tone="warn">Not paid yet</Badge>
            )}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Hide details' : 'See details'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            await savePdf(
              slug,
              `/payroll/entries/${e.id}/payslip`,
              `payslip-${period.periodStart.slice(0, 7)}.pdf`,
            );
            setBusy(false);
          }}
        >
          Download payslip
        </Button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-slate-100 pt-2 text-sm">
          <ul className="space-y-1">
            {e.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span>
                  {l.description ?? humanize(l.type)}
                  {l.minutes ? <span className="text-slate-500"> · {l.minutes} min</span> : null}
                </span>
                <MoneyText paise={l.amountPaise} />
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-slate-100 pt-1">
            <span>Earned</span>
            <MoneyText paise={e.grossPaise} />
          </p>
          {e.adjustmentsPaise !== 0 && (
            <p className="flex justify-between">
              <span>Bonuses and deductions</span>
              <MoneyText paise={e.adjustmentsPaise} />
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
