import clsx from 'clsx';
import { formatDate } from '@/lib/format';
import { daysUntil } from './platform';

/** used / max with a thin bar: amber near the limit, red at it, no bar when the plan has no limit. */
export function UsageBar({ used, max }: { used: number | null; max: number | null }) {
  const n = used ?? 0;
  if (max === null) return <span className="tabular-nums text-slate-700">{n}</span>;
  const pct = Math.min(100, Math.round((100 * n) / Math.max(1, max)));
  return (
    <span className="inline-block min-w-[5.5rem] text-right">
      <span className="tabular-nums text-slate-700">
        {n} / {max}
      </span>
      <span className="mt-1 block h-1 rounded-full bg-slate-100">
        <span
          className={clsx(
            'anim-grow block h-1 rounded-full',
            pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-brand',
          )}
          style={{ width: `${pct}%` }}
        />
      </span>
    </span>
  );
}

/** "in 5 days", "today", "ended 2 days ago": red when it is about to end. */
export function TrialEnds({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-slate-400">-</span>;
  const days = daysUntil(iso);
  const text =
    days > 1
      ? `in ${days} days`
      : days === 1
        ? 'tomorrow'
        : days === 0
          ? 'today'
          : `ended ${-days}d ago`;
  return (
    <span>
      <span className="block text-sm text-slate-800">{formatDate(iso)}</span>
      <span className={clsx('text-xs', days <= 3 ? 'font-medium text-red-600' : 'text-slate-500')}>
        {text}
      </span>
    </span>
  );
}
