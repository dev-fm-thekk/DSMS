import { Link } from 'react-router';
import { clsx } from 'clsx';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { SetupChecklist } from './SetupChecklist';
import { Card, MoneyText, PageHeader, Stat } from '@/components/ui';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { formatDate, humanize, methodLabel, money } from '@/lib/format';

type Period = 'today' | 'week' | 'month';

interface Dashboard {
  period: Period;
  from: string;
  to: string;
  revenue: {
    invoicedPaise: number;
    invoices: number;
    gstPaise: number;
    byStream: { lineType: string; taxablePaise: number }[];
    byCourse: { course: string; taxablePaise: number }[];
  };
  collections: {
    collectedPaise: number;
    byMethod: { method: string; collectedPaise: number; payments: number }[];
  };
  dues: { balancePaise: number; dueNowPaise: number; byBucket: Record<string, number> };
  lessons: { completed: number; upcoming: number; noShows: number; cancelled: number };
  learners: { active: number; joined: number };
  enquiries: { created: number; converted: number; conversionPct: number | null };
  fleet: { costThisMonthPaise: number; breakdowns30d: number };
  licensing: { firstAttemptPassRatePct: number | null; firstAttemptsDecided: number };
}

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
];

export function StaffHome() {
  const { can } = useTenant();
  return can('report:view') ? <OwnerHome /> : <DeskHome />;
}

function Bars({
  rows,
  format,
}: {
  rows: { label: string; value: number }[];
  format: (n: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="text-sm text-slate-500">Nothing yet.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="flex justify-between gap-2">
            <span>{r.label}</span>
            <span className="tabular-nums text-slate-600">{format(r.value)}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-slate-100">
            <div
              className="anim-grow h-1.5 rounded-full bg-brand"
              style={{ width: `${Math.round((100 * r.value) / max)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Owner and manager: how the school is doing, today, this week or this month. */
function OwnerHome() {
  const [period, setPeriod] = useState<Period>('today');
  const q = useSchoolQuery<Dashboard>(['dashboard'], '/dashboard', { period });
  return (
    <>
      <SetupChecklist />
      <PageHeader
        title="Dashboard"
        subtitle={
          q.data
            ? q.data.from === q.data.to
              ? formatDate(q.data.from)
              : `${formatDate(q.data.from)} to ${formatDate(q.data.to)}`
            : undefined
        }
        actions={
          <div
            role="group"
            aria-label="Period"
            className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-sm"
          >
            {PERIODS.map((p) => (
              <button
                key={p.id}
                aria-pressed={period === p.id}
                onClick={() => setPeriod(p.id)}
                className={clsx(
                  'min-h-9 rounded-md px-3 font-medium',
                  period === p.id ? 'bg-white shadow-sm' : 'text-slate-600',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />
      <Async query={q}>
        {(d) => (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <Stat
                label="Billed"
                value={money(d.revenue.invoicedPaise)}
                hint={`${d.revenue.invoices} invoice${d.revenue.invoices === 1 ? '' : 's'}, GST ${money(d.revenue.gstPaise)}`}
              />
              <Stat label="Collected" value={money(d.collections.collectedPaise)} tone="good" />
              <Stat
                label="Due now"
                value={money(d.dues.dueNowPaise)}
                hint={`${money(d.dues.balancePaise)} owed in all`}
                tone={d.dues.dueNowPaise > 0 ? 'bad' : undefined}
              />
              <Stat
                label="Lessons taken"
                value={d.lessons.completed}
                hint={`${d.lessons.upcoming} coming up, ${d.lessons.noShows} no-shows`}
              />
              <Stat
                label="New enquiries"
                value={d.enquiries.created}
                hint={`${d.enquiries.converted} joined${d.enquiries.conversionPct !== null ? ` (${d.enquiries.conversionPct}%)` : ''}`}
              />
              <Stat
                label="Active learners"
                value={d.learners.active}
                hint={`${d.learners.joined} joined`}
              />
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <Card>
                <h2 className="mb-3 font-medium">Earned, by kind</h2>
                <Bars
                  rows={d.revenue.byStream.map((s) => ({
                    label: humanize(s.lineType),
                    value: s.taxablePaise,
                  }))}
                  format={money}
                />
              </Card>
              <Card>
                <h2 className="mb-3 font-medium">Earned, by course</h2>
                <Bars
                  rows={d.revenue.byCourse.map((c) => ({ label: c.course, value: c.taxablePaise }))}
                  format={money}
                />
              </Card>
              <Card>
                <h2 className="mb-3 font-medium">Collected, by how it was paid</h2>
                <Bars
                  rows={d.collections.byMethod.map((m) => ({
                    label: `${methodLabel(m.method)} (${m.payments})`,
                    value: m.collectedPaise,
                  }))}
                  format={money}
                />
              </Card>
              <Card>
                <h2 className="mb-3 font-medium">Cars and tests</h2>
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <dt>Car running cost this month</dt>
                    <dd>
                      <MoneyText paise={d.fleet.costThisMonthPaise} />
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Breakdowns, last 30 days</dt>
                    <dd>{d.fleet.breakdowns30d}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt>Driving test, passed first time</dt>
                    <dd>
                      {d.licensing.firstAttemptPassRatePct === null
                        ? 'No results yet'
                        : `${d.licensing.firstAttemptPassRatePct}%`}
                    </dd>
                  </div>
                </dl>
              </Card>
            </div>
          </div>
        )}
      </Async>
    </>
  );
}

interface EnquirySummary {
  open: number;
  overdueFollowUps: number;
  dueToday: number;
  unassigned: number;
  last30Days: { created: number; converted: number };
}
interface Dues {
  items: {
    invoiceId: string;
    invoiceNumber: string;
    learner: { id: string; fullName: string; phone: string };
    dueNowPaise: number;
    balancePaise: number;
    daysOverdue: number;
  }[];
  totals: { balancePaise: number; dueNowPaise: number };
}

/** Office staff: what needs doing at the desk right now. */
function DeskHome() {
  const { slug, can } = useTenant();
  const enquiries = useSchoolQuery<EnquirySummary>(
    ['enquiries', 'summary'],
    '/enquiries/summary',
    undefined,
    { enabled: can('enquiry:read') },
  );
  const dues = useSchoolQuery<Dues>(
    ['dues', 'top'],
    '/billing/dues',
    { limit: 5 },
    { enabled: can('invoice:write') },
  );
  return (
    <>
      <PageHeader title="Today at the desk" />
      <div className="space-y-4">
        {can('enquiry:read') && (
          <Async query={enquiries}>
            {(e) => (
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Open enquiries" value={e.open} />
                <Stat
                  label="Follow-ups overdue"
                  value={e.overdueFollowUps}
                  tone={e.overdueFollowUps > 0 ? 'bad' : undefined}
                />
                <Stat label="Follow-ups today" value={e.dueToday} />
                <Stat
                  label="Nobody looking after"
                  value={e.unassigned}
                  tone={e.unassigned > 0 ? 'bad' : undefined}
                />
              </div>
            )}
          </Async>
        )}
        {can('invoice:write') && (
          <Card>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="font-medium">Who owes money</h2>
              <Link to={`/t/${slug}/billing`} className="text-sm text-brand underline">
                All dues
              </Link>
            </div>
            <Async query={dues}>
              {(d) =>
                d.items.length === 0 ? (
                  <p className="text-sm text-slate-500">Nobody owes anything right now.</p>
                ) : (
                  <>
                    <p className="mb-2 text-sm text-slate-600">
                      <MoneyText
                        paise={d.totals.dueNowPaise}
                        className="font-semibold text-red-600"
                      />{' '}
                      due now, <MoneyText paise={d.totals.balancePaise} /> owed in all
                    </p>
                    <ul className="divide-y divide-slate-100">
                      {d.items.map((i) => (
                        <li
                          key={i.invoiceId}
                          className="flex items-center justify-between gap-3 py-2 text-sm"
                        >
                          <span>
                            <Link
                              to={`/t/${slug}/learners/${i.learner.id}`}
                              className="font-medium hover:underline"
                            >
                              {i.learner.fullName}
                            </Link>
                            <span className="block text-xs text-slate-500">
                              {i.invoiceNumber}
                              {i.daysOverdue > 0 ? ` · ${i.daysOverdue} days late` : ''}
                            </span>
                          </span>
                          <MoneyText
                            paise={i.dueNowPaise || i.balancePaise}
                            className="font-medium"
                          />
                        </li>
                      ))}
                    </ul>
                  </>
                )
              }
            </Async>
          </Card>
        )}
      </div>
    </>
  );
}
