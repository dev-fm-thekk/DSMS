import { ArrowRightLeft, Pencil, Plus } from 'lucide-react';
import { formatDate, humanize, money } from '@/lib/format';
import { FEATURES, type AuditRow } from './platform';

const short = (v: unknown): string =>
  v === null || v === undefined || v === ''
    ? 'none'
    : typeof v === 'object'
      ? JSON.stringify(v)
      : String(v);

const limitText = (v: unknown) => (v === null || v === undefined ? 'no limit' : String(v));

/** A plan as one readable line: price, limits, what is switched on, who can see it. */
function planDetail(c: Record<string, unknown>): string | null {
  const parts: string[] = [];
  if ('monthlyPricePaise' in c)
    parts.push(
      c.monthlyPricePaise ? `${money(Number(c.monthlyPricePaise))}/month` : 'custom price',
    );
  if ('maxVehicles' in c)
    parts.push(
      `cars ${limitText(c.maxVehicles)}, instructors ${limitText(c.maxInstructors)}, learners ${limitText(c.maxActiveLearners)}`,
    );
  if (c.features && typeof c.features === 'object') {
    const on = Object.entries(c.features as Record<string, boolean>)
      .filter(([, v]) => v)
      .map(([k]) => FEATURES.find(([key]) => key === k)?.[1] ?? humanize(k));
    parts.push(on.length ? `includes ${on.join(', ').toLowerCase()}` : 'no extras');
  }
  if ('isPublic' in c) parts.push(c.isPublic ? 'public' : 'hidden');
  return parts.join(' · ') || null;
}

/** One line of what happened and one of the details, from the kind of record and what changed. */
export function describe(r: AuditRow): { what: string; detail: string | null } {
  const c = r.changes ?? {};
  const school = r.tenant_name ?? 'a school';
  if (r.entity_type === 'tenant' && r.action === 'status_change') {
    const reason = c.reason ? ` (${short(c.reason)})` : '';
    return {
      what: `changed the status of ${school}`,
      detail: `${humanize(short(c.from))} to ${humanize(short(c.to))}${reason}`,
    };
  }
  if (r.entity_type === 'tenant' && r.action === 'create')
    return { what: `created ${school}`, detail: null };
  if (r.entity_type === 'tenant')
    return {
      what: `edited ${school}`,
      detail:
        Object.entries(c)
          .map(([k, v]) => `${humanize(k)}: ${short(v)}`)
          .join(', ') || null,
    };
  if (r.entity_type === 'tenant_plan') {
    const parts: string[] = [];
    if (c.planCode) parts.push(`plan ${short(c.planCode)}`);
    if (c.trialEndsAt !== undefined)
      parts.push(
        c.trialEndsAt ? `trial ends ${formatDate(String(c.trialEndsAt))}` : 'trial end cleared',
      );
    if (c.planOverrides) parts.push('limits changed for this school');
    return { what: `changed the plan of ${school}`, detail: parts.join(', ') || null };
  }
  if (r.entity_type === 'plan') {
    const name = c.name ? ` "${short(c.name)}"` : '';
    return {
      what: r.action === 'create' ? `added a plan${name}` : `changed a plan${name}`,
      detail: planDetail(c),
    };
  }
  return { what: `${humanize(r.action)} ${humanize(r.entity_type)}`.toLowerCase(), detail: null };
}

const ICON = { create: Plus, status_change: ArrowRightLeft } as const;

/** One line of the activity list: who, what, the details, and the time. */
export function AuditItem({ r, showDate }: { r: AuditRow; showDate?: boolean }) {
  const { what, detail } = describe(r);
  const Icon = ICON[r.action as keyof typeof ICON] ?? Pencil;
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        aria-hidden
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600"
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-900">
          <span className="font-medium">{r.actor_name ?? 'The system'}</span> {what}
        </p>
        {detail && <p className="mt-0.5 break-words text-sm text-slate-500">{detail}</p>}
      </div>
      <time
        dateTime={r.created_at}
        className="shrink-0 text-right text-xs tabular-nums text-slate-500"
      >
        {showDate && <span className="block">{formatDate(r.created_at)}</span>}
        <span className="block">
          {new Date(r.created_at).toLocaleTimeString('en-IN', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </span>
      </time>
    </li>
  );
}
