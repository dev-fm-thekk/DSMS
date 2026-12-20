import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { SelectField, TextField } from '@/components/forms';
import { Badge, Button, Card, EmptyState, Modal, MoneyText, PageHeader } from '@/components/ui';
import { formatDate, humanize, toPaise } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { savePdf } from '@/lib/pdf';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';

interface Period {
  id: string;
  periodStart: string;
  periodEnd: string;
  status: string;
  totalNetPaise?: number;
  entries?: number;
}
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
  instructorName: string;
  minutesTaught: number;
  grossPaise: number;
  adjustmentsPaise: number;
  netPaise: number;
  paidAt: string | null;
  paymentReference: string | null;
  lines: Line[];
}
interface PeriodDetail extends Omit<Period, 'entries'> {
  entries: Entry[];
  /** Only sent right after "Work out pay"; the period's own page does not include it. */
  withoutRate?: { instructorName?: string; name?: string }[];
}

export function PayrollPage() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const list = useSchoolQuery<{ data: Period[] }>(['payroll-periods'], '/payroll/periods');
  return openId ? (
    <PeriodView id={openId} onBack={() => setOpenId(null)} />
  ) : (
    <>
      <PageHeader
        title="Payroll"
        subtitle="Pay is worked out from the lessons each instructor taught"
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> New pay period
          </Button>
        }
      />
      <Async query={list}>
        {({ data }) =>
          data.length === 0 ? (
            <EmptyState
              title="No pay periods yet"
              hint="Start one for the month you want to pay."
            />
          ) : (
            <ul className="space-y-2">
              {data.map((p) => (
                <li key={p.id}>
                  <button className="w-full text-left" onClick={() => setOpenId(p.id)}>
                    <Card className="flex items-center justify-between gap-2 p-3">
                      <span>
                        <span className="block font-medium">
                          {formatDate(p.periodStart)} to {formatDate(p.periodEnd)}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {p.entries ?? 0} instructors
                        </span>
                      </span>
                      <span className="text-right">
                        <MoneyText paise={p.totalNetPaise ?? 0} />
                        <span className="block">
                          <Badge tone={p.status === 'finalized' ? 'good' : 'neutral'}>
                            {humanize(p.status)}
                          </Badge>
                        </span>
                      </span>
                    </Card>
                  </button>
                </li>
              ))}
            </ul>
          )
        }
      </Async>
      {adding && (
        <NewPeriod
          onClose={() => setAdding(false)}
          onCreated={(id) => {
            setAdding(false);
            setOpenId(id);
          }}
        />
      )}
    </>
  );
}

function NewPeriod({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [from, setFrom] = useState(iso(first));
  const [to, setTo] = useState(iso(last));
  const create = useSchoolAction<{ id: string }>({ refresh: [['payroll-periods']] });
  return (
    <Modal open onClose={onClose} title="New pay period">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            { path: '/payroll/periods', body: { periodStart: from, periodEnd: to } },
            { onSuccess: (p) => onCreated(p.id) },
          );
        }}
      >
        <TextField label="From" type="date" required value={from} onChange={setFrom} />
        <TextField label="To" type="date" required value={to} onChange={setTo} />
        <p className="text-xs text-slate-500">Periods cannot overlap.</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PeriodView({ id, onBack }: { id: string; onBack: () => void }) {
  const { slug } = useTenant();
  const q = useSchoolQuery<PeriodDetail>(['payroll-period', id], `/payroll/periods/${id}`);
  const act = useSchoolAction({ refresh: [['payroll-period', id], ['payroll-periods']] });
  const [adjusting, setAdjusting] = useState<Entry | null>(null);
  return (
    <Async query={q}>
      {(p) => (
        <>
          <button onClick={onBack} className="mb-2 text-sm text-slate-600 hover:underline">
            ← All pay periods
          </button>
          <PageHeader
            title={`${formatDate(p.periodStart)} to ${formatDate(p.periodEnd)}`}
            subtitle={humanize(p.status)}
            actions={
              p.status === 'draft' && (
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    loading={act.isPending}
                    onClick={() => act.mutate({ path: `/payroll/periods/${id}/compute` })}
                  >
                    Work out pay
                  </Button>
                  <Button
                    loading={act.isPending}
                    disabled={p.entries.length === 0}
                    onClick={() => act.mutate({ path: `/payroll/periods/${id}/finalize` })}
                  >
                    Finalise
                  </Button>
                </div>
              )
            }
          />
          {(p.withoutRate?.length ?? 0) > 0 && (
            <p className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Some instructors taught but have no pay rate set, so they are missing here.
            </p>
          )}
          {p.entries.length === 0 ? (
            <EmptyState
              title="No pay worked out yet"
              hint="Tap Work out pay to add up completed lessons."
            />
          ) : (
            <ul className="space-y-3">
              {p.entries.map((e) => (
                <li key={e.id}>
                  <Card>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">{e.instructorName}</p>
                        <p className="text-xs text-slate-500">
                          {Math.round((e.minutesTaught / 60) * 10) / 10} hours taught
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold">
                          <MoneyText paise={e.netPaise} />
                        </p>
                        <p className="text-xs text-slate-500">
                          Earned <MoneyText paise={e.grossPaise} />
                          {e.adjustmentsPaise !== 0 && (
                            <>
                              , adjustments <MoneyText paise={e.adjustmentsPaise} />
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {p.status === 'draft' && (
                        <Button size="sm" variant="secondary" onClick={() => setAdjusting(e)}>
                          Bonus or deduction
                        </Button>
                      )}
                      {p.status === 'finalized' && !e.paidAt && (
                        <Button
                          size="sm"
                          loading={act.isPending}
                          onClick={() =>
                            act.mutate({ path: `/payroll/entries/${e.id}/pay`, body: {} })
                          }
                        >
                          Mark paid
                        </Button>
                      )}
                      {e.paidAt && <Badge tone="good">Paid {formatDate(e.paidAt)}</Badge>}
                      {p.status === 'finalized' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            void savePdf(
                              slug,
                              `/payroll/entries/${e.id}/payslip`,
                              `payslip-${e.instructorName.replaceAll(' ', '-')}.pdf`,
                            )
                          }
                        >
                          Payslip
                        </Button>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          {adjusting && (
            <Adjust entry={adjusting} periodId={id} onClose={() => setAdjusting(null)} />
          )}
        </>
      )}
    </Async>
  );
}

function Adjust({
  entry,
  periodId,
  onClose,
}: {
  entry: Entry;
  periodId: string;
  onClose: () => void;
}) {
  const [type, setType] = useState('bonus');
  const [amount, setAmount] = useState('');
  const [why, setWhy] = useState('');
  const act = useSchoolAction({ success: 'Added', refresh: [['payroll-period', periodId]] });
  const paise = toPaise(amount);
  return (
    <Modal open onClose={onClose} title={`Adjust ${entry.instructorName}'s pay`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (paise)
            act.mutate(
              {
                path: `/payroll/entries/${entry.id}/adjustments`,
                body: { type, amountPaise: paise, description: why },
              },
              { onSuccess: onClose },
            );
        }}
      >
        <SelectField label="What" value={type} onChange={setType}>
          <option value="bonus">Bonus (adds)</option>
          <option value="deduction">Deduction (takes off)</option>
          <option value="fine_recovery">Fine recovery (takes off)</option>
        </SelectField>
        <TextField
          label="Amount (₹)"
          inputMode="decimal"
          required
          value={amount}
          onChange={setAmount}
        />
        <TextField label="Reason" required minLength={3} value={why} onChange={setWhy} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={act.isPending} disabled={!paise}>
            Add
          </Button>
        </div>
      </form>
    </Modal>
  );
}
