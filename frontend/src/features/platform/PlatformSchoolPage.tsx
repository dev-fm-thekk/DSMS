import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { ArrowLeft, Mail, Pencil, Phone, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { businessDate, GST_STATES } from '@dsms/shared';
import { Async } from '@/components/Async';
import { TextField, SelectField } from '@/components/forms';
import { Button, Card, EmptyState, Modal, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { AuditItem } from './audit';
import { TrialEnds } from './parts';
import { usePlans, type AuditRow, type School } from './platform';
import { SuspendDialog } from './SuspendDialog';
import { usePlatformSend } from './useAction';

interface Owner {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
}
interface Detail extends School {
  plan_overrides: Record<string, unknown> | null;
  suspended_at: string | null;
  legal_name: string | null;
  display_name: string | null;
  gstin: string | null;
  state_code: string | null;
  address: string | null;
  city: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  timezone: string | null;
  invoice_prefix: string | null;
  owners: Owner[];
}

const Item = ({ k, v }: { k: string; v: React.ReactNode }) =>
  v ? (
    <div>
      <dt className="text-xs text-slate-500">{k}</dt>
      <dd className="text-sm text-slate-900">{v}</dd>
    </div>
  ) : null;

/** One usage line: what the school uses against what its plan (and any override) allows. */
function UsageRow({
  label,
  used,
  max,
}: {
  label: string;
  used: number | null;
  max: number | null;
}) {
  const n = used ?? 0;
  const pct = max === null ? 0 : Math.min(100, Math.round((100 * n) / Math.max(1, max)));
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="tabular-nums font-medium">
          {n}
          {max === null ? ' (no limit)' : ` / ${max}`}
        </span>
      </div>
      {max !== null && (
        <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
          <div
            className={clsx(
              'anim-grow h-1.5 rounded-full',
              pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-brand',
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * One school as the platform operator sees it: who owns it, what plan it is on, what it uses, its history, and the
 * few things the operator may change. The school's own records (learners, lessons, invoices) are never shown here.
 */
export function PlatformSchoolPage() {
  const { id = '' } = useParams();
  const memberships = useSession((s) => s.memberships);
  const q = useQuery({
    queryKey: ['platform', 'tenant', id],
    queryFn: () => api.get<Detail>(`/platform/tenants/${id}`),
  });
  const history = useQuery({
    queryKey: ['platform', 'audit', 'school', id],
    queryFn: () =>
      api.get<{ data: AuditRow[] }>('/platform/audit', {
        tenantId: id,
        entityType: 'tenant,tenant_plan',
        limit: 8,
      }),
  });
  const plans = usePlans();
  const [dialog, setDialog] = useState<null | 'plan' | 'rename' | 'suspend'>(null);
  const status = usePlatformSend<{ status: string; reason: string }>({
    success: 'Status changed',
    path: `/platform/tenants/${id}/status`,
  });
  const reactivate = usePlatformSend<object>({
    success: 'School reactivated',
    path: `/platform/tenants/${id}/reactivate`,
  });

  return (
    <>
      <Link
        to="/platform"
        className="mb-2 inline-flex items-center gap-1 text-sm text-slate-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> Schools
      </Link>
      <Async query={q}>
        {(s) => {
          const plan = plans.data?.find((p) => p.code === s.plan_code);
          const member = memberships.some((m) => m.slug === s.slug);
          const overrides = s.plan_overrides ?? {};
          const hasOverrides = ['max_vehicles', 'max_instructors', 'max_active_learners'].some(
            (k) => typeof overrides[k] === 'number',
          );
          return (
            <>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-semibold">{s.name}</h1>
                    <StatusBadge status={s.status} />
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500">
                    /{s.slug} · joined {formatDate(s.created_at)}
                  </p>
                  {s.status === 'suspended' && s.suspended_reason && (
                    <p className="mt-1 text-sm text-red-700">Suspended: {s.suspended_reason}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {member && (
                    <Link
                      to={`/t/${s.slug}`}
                      className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium shadow-sm transition-colors hover:bg-slate-50"
                    >
                      Open the school's app
                    </Link>
                  )}
                  {s.status === 'suspended' || s.status === 'cancelled' ? (
                    <Button loading={reactivate.isPending} onClick={() => reactivate.mutate({})}>
                      Reactivate
                    </Button>
                  ) : (
                    <>
                      {(s.status === 'trialing' || s.status === 'past_due') && (
                        <Button
                          loading={status.isPending}
                          onClick={() =>
                            status.mutate({ status: 'active', reason: 'Subscription paid' })
                          }
                        >
                          Mark as paying
                        </Button>
                      )}
                      {s.status === 'active' && (
                        <Button
                          variant="secondary"
                          loading={status.isPending}
                          onClick={() =>
                            status.mutate({ status: 'past_due', reason: 'Payment overdue' })
                          }
                        >
                          Mark payment overdue
                        </Button>
                      )}
                      <Button variant="secondary" onClick={() => setDialog('suspend')}>
                        Suspend
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <p className="mb-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                <span>
                  You manage the school from here. Its learners, lessons and invoices stay private
                  to the school, and platform admins do not open them.
                </span>
              </p>

              <div className="grid gap-4 md:grid-cols-2">
                <Card className="space-y-4">
                  <h2 className="font-medium">Usage</h2>
                  <UsageRow label="Cars" used={s.vehicles} max={s.max_vehicles} />
                  <UsageRow label="Instructors" used={s.instructors} max={s.max_instructors} />
                  <UsageRow
                    label="Active learners"
                    used={s.active_learners}
                    max={s.max_active_learners}
                  />
                </Card>

                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-medium">Plan</h2>
                    <Button size="sm" variant="secondary" onClick={() => setDialog('plan')}>
                      <Pencil className="size-3.5" aria-hidden /> Change
                    </Button>
                  </div>
                  <p className="text-2xl font-semibold tracking-tight">
                    {s.plan_name}
                    {plan?.monthly_price_paise ? (
                      <span className="text-sm font-normal text-slate-500">
                        {' '}
                        {money(plan.monthly_price_paise)} / month
                      </span>
                    ) : null}
                  </p>
                  {s.status === 'trialing' && (
                    <div>
                      <p className="text-xs text-slate-500">Free trial ends</p>
                      <TrialEnds iso={s.trial_ends_at} />
                    </div>
                  )}
                  {hasOverrides && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      This school has its own limits instead of the plan's.
                    </p>
                  )}
                </Card>

                <Card className="space-y-3">
                  <h2 className="font-medium">Owner</h2>
                  {s.owners.length === 0 ? (
                    <p className="text-sm text-slate-500">No active owner is on record.</p>
                  ) : (
                    <ul className="space-y-3">
                      {s.owners.map((o) => (
                        <li key={o.id}>
                          <p className="text-sm font-medium">{o.full_name}</p>
                          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {o.phone && (
                              <a
                                className="inline-flex items-center gap-1 text-brand hover:underline"
                                href={`tel:${o.phone}`}
                              >
                                <Phone className="size-3.5" aria-hidden /> {o.phone}
                              </a>
                            )}
                            {o.email && (
                              <a
                                className="inline-flex items-center gap-1 text-brand hover:underline"
                                href={`mailto:${o.email}`}
                              >
                                <Mail className="size-3.5" aria-hidden /> {o.email}
                              </a>
                            )}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-medium">School details</h2>
                    <Button size="sm" variant="secondary" onClick={() => setDialog('rename')}>
                      <Pencil className="size-3.5" aria-hidden /> Rename
                    </Button>
                  </div>
                  <dl className="grid grid-cols-2 gap-3">
                    <Item k="Legal name" v={s.legal_name} />
                    <Item k="GSTIN" v={s.gstin} />
                    <Item
                      k="Address"
                      v={[s.address, s.city, s.pincode].filter(Boolean).join(', ')}
                    />
                    <Item k="State" v={s.state_code ? GST_STATES[s.state_code] : null} />
                    <Item k="Phone" v={s.phone} />
                    <Item k="Email" v={s.email} />
                    <Item k="Invoice prefix" v={s.invoice_prefix} />
                    <Item k="Time zone" v={s.timezone} />
                  </dl>
                </Card>
              </div>

              <section className="mt-6" aria-label="Recent changes">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="font-medium">Recent changes</h2>
                  <Link
                    to={`/platform/activity?school=${s.id}`}
                    className="text-sm text-brand hover:underline"
                  >
                    All activity
                  </Link>
                </div>
                <Async query={history}>
                  {(h) =>
                    h.data.length === 0 ? (
                      <EmptyState title="Nothing recorded for this school yet" art="inbox" />
                    ) : (
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
                        {h.data.map((r) => (
                          <AuditItem key={r.id} r={r} showDate />
                        ))}
                      </ul>
                    )
                  }
                </Async>
              </section>

              {dialog === 'suspend' && <SuspendDialog school={s} onClose={() => setDialog(null)} />}
              {dialog === 'plan' && <ChangePlanDialog school={s} onClose={() => setDialog(null)} />}
              {dialog === 'rename' && <RenameDialog school={s} onClose={() => setDialog(null)} />}
            </>
          );
        }}
      </Async>
    </>
  );
}

const limitInput = (v: unknown) => (typeof v === 'number' ? String(v) : '');
const validLimit = (s: string) => s.trim() === '' || (/^\d+$/.test(s.trim()) && Number(s) > 0);

function ChangePlanDialog({ school, onClose }: { school: Detail; onClose: () => void }) {
  const plans = usePlans();
  const o = school.plan_overrides ?? {};
  const currentEnd = school.trial_ends_at
    ? businessDate(new Date(school.trial_ends_at), school.timezone ?? 'Asia/Kolkata')
    : '';
  const [f, setF] = useState({
    plan: school.plan_code,
    trialEnd: currentEnd,
    cars: limitInput(o.max_vehicles),
    instructors: limitInput(o.max_instructors),
    learners: limitInput(o.max_active_learners),
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const save = usePlatformSend<object>({
    success: 'Plan updated',
    method: 'put',
    path: `/platform/tenants/${school.id}/plan`,
  });
  const ok = validLimit(f.cars) && validLimit(f.instructors) && validLimit(f.learners);

  return (
    <Modal open onClose={onClose} title={`Plan for ${school.name}`} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
          const body: Record<string, unknown> = {
            planCode: f.plan,
            // a replacement set: a limit left empty falls back to the plan's own; the features it may have stay
            planOverrides: {
              ...(o.features ? { features: o.features } : {}),
              ...(num(f.cars) !== undefined ? { max_vehicles: num(f.cars) } : {}),
              ...(num(f.instructors) !== undefined ? { max_instructors: num(f.instructors) } : {}),
              ...(num(f.learners) !== undefined ? { max_active_learners: num(f.learners) } : {}),
            },
          };
          if (f.trialEnd !== currentEnd)
            body.trialEndsAt = f.trialEnd
              ? new Date(`${f.trialEnd}T23:59:00+05:30`).toISOString()
              : null;
          save.mutate(body, { onSuccess: onClose });
        }}
      >
        <SelectField label="Plan" value={f.plan} onChange={set('plan')}>
          {(plans.data ?? []).map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
              {p.monthly_price_paise ? ` (${money(p.monthly_price_paise)}/month)` : ''}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Free trial ends"
          type="date"
          hint="Clear it for no trial end."
          value={f.trialEnd}
          onChange={set('trialEnd')}
        />
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">
            Limits for this school only
          </p>
          <p className="mb-2 text-xs text-slate-500">
            Leave a box empty to use the plan's own limit.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextField label="Cars" inputMode="numeric" value={f.cars} onChange={set('cars')} />
            <TextField
              label="Instructors"
              inputMode="numeric"
              value={f.instructors}
              onChange={set('instructors')}
            />
            <TextField
              label="Active learners"
              inputMode="numeric"
              value={f.learners}
              onChange={set('learners')}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={save.isPending} disabled={!ok}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RenameDialog({ school, onClose }: { school: Detail; onClose: () => void }) {
  const [name, setName] = useState(school.name);
  const [slug, setSlug] = useState(school.slug);
  const save = usePlatformSend<object>({
    success: 'Saved',
    method: 'patch',
    path: `/platform/tenants/${school.id}`,
  });
  const changed = name.trim() !== school.name || slug !== school.slug;
  return (
    <Modal open onClose={onClose} title={`Rename ${school.name}`}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              ...(name.trim() !== school.name ? { name: name.trim() } : {}),
              ...(slug !== school.slug ? { slug } : {}),
            },
            { onSuccess: onClose },
          );
        }}
      >
        <TextField label="School name" required value={name} onChange={setName} autoFocus />
        <TextField
          label="Address on this site"
          required
          value={slug}
          onChange={(v) => setSlug(v.toLowerCase().replaceAll(/[^a-z0-9-]/g, '-'))}
          hint="Changing it breaks links people saved to the old address."
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={save.isPending}
            disabled={!changed || name.trim().length < 2}
          >
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
