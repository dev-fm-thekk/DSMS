import { Plus, Trash2 } from 'lucide-react';
import { SelectField, TextField } from '@/components/forms';
import { Button, MoneyText } from '@/components/ui';
import { toPaise } from '@/lib/format';

export interface InstallmentRow {
  label: string;
  amount: string;
  trigger: string;
  dueDate: string;
}

const TRIGGERS: [string, string][] = [
  ['on_enrollment', 'When the course starts'],
  ['before_ll_test', 'Before the learner licence test'],
  ['before_dl_test', 'Before the driving test'],
  ['fixed_date', 'On a set date'],
];

export const emptyRow = (n: number): InstallmentRow => ({
  label: `Payment ${n}`,
  amount: '',
  trigger: n === 1 ? 'on_enrollment' : 'fixed_date',
  dueDate: '',
});

/** The rows as the API wants them, or null while something is missing. */
export function toInstallments(rows: InstallmentRow[]) {
  const out = rows.map((r) => ({
    label: r.label.trim(),
    amountPaise: toPaise(r.amount),
    trigger: r.trigger,
    dueDate: r.trigger === 'fixed_date' ? r.dueDate : null,
  }));
  if (out.some((r) => !r.label || !r.amountPaise || (r.trigger === 'fixed_date' && !r.dueDate)))
    return null;
  return out as { label: string; amountPaise: number; trigger: string; dueDate: string | null }[];
}

export const totalOf = (rows: InstallmentRow[]) =>
  rows.reduce((a, r) => a + (toPaise(r.amount) ?? 0), 0);

/** Split the amount into `count` equal instalments (any odd paise go on the first). */
export function evenRows(netPaise: number, count: number): InstallmentRow[] {
  const base = Math.floor(netPaise / count);
  return Array.from({ length: count }, (_, i) => {
    const row = emptyRow(i + 1);
    const amount = i === 0 ? netPaise - base * (count - 1) : base;
    return { ...row, amount: String(amount / 100) };
  });
}

/** Rows for the office's own payment plan. The total must match what the learner owes, to the paisa. */
export function InstallmentEditor({
  netPaise,
  rows,
  onChange,
}: {
  netPaise: number;
  rows: InstallmentRow[];
  onChange: (rows: InstallmentRow[]) => void;
}) {
  const total = totalOf(rows);
  const diff = netPaise - total;
  const set = (i: number, k: keyof InstallmentRow, v: string) =>
    onChange(rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={i} className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
              <TextField
                label="Name"
                required
                value={r.label}
                onChange={(v) => set(i, 'label', v)}
              />
              <TextField
                label="Amount (₹)"
                inputMode="decimal"
                required
                value={r.amount}
                onChange={(v) => set(i, 'amount', v)}
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <SelectField label="Due" value={r.trigger} onChange={(v) => set(i, 'trigger', v)}>
                {TRIGGERS.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </SelectField>
              {r.trigger === 'fixed_date' && (
                <TextField
                  label="On"
                  type="date"
                  required
                  value={r.dueDate}
                  onChange={(v) => set(i, 'dueDate', v)}
                />
              )}
            </div>
            {rows.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange(rows.filter((_, n) => n !== i))}
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {rows.length < 12 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onChange([...rows, emptyRow(rows.length + 1)])}
          >
            <Plus className="size-4" aria-hidden /> Add a payment
          </Button>
        )}
        {rows.length > 1 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange(
                evenRows(netPaise, rows.length).map((e, i) => ({ ...rows[i]!, amount: e.amount })),
              )
            }
          >
            Split evenly
          </Button>
        )}
      </div>
      <p role="status" className={`text-sm ${diff === 0 ? 'text-emerald-700' : 'text-red-600'}`}>
        {diff === 0 ? (
          <>
            The payments add up to <MoneyText paise={netPaise} />.
          </>
        ) : diff > 0 ? (
          <>
            <MoneyText paise={diff} /> still to share out (of <MoneyText paise={netPaise} />
            ).
          </>
        ) : (
          <>
            Over by <MoneyText paise={-diff} />. The total must be <MoneyText paise={netPaise} />.
          </>
        )}
      </p>
    </div>
  );
}
