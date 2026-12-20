import { Check, Minus, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Async } from '@/components/Async';
import { TextField } from '@/components/forms';
import { Badge, Button, Card, Modal, PageHeader } from '@/components/ui';
import { money, toPaise } from '@/lib/format';
import { FEATURES, usePlans, useSchools, type Plan } from './platform';
import { usePlatformSend } from './useAction';

const limit = (n: number | null) => (n === null ? 'No limit' : n.toLocaleString('en-IN'));

/** The plans schools can be on: what each costs and allows. Changing a plan changes it for every school on it. */
export function PlatformPlansPage() {
  const plans = usePlans();
  const schools = useSchools();
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);
  const onPlan = (code: string) => (schools.data ?? []).filter((s) => s.plan_code === code).length;

  return (
    <>
      <PageHeader
        title="Plans"
        subtitle="What each plan costs and allows"
        actions={
          <Button onClick={() => setEditing('new')}>
            <Plus className="size-4" aria-hidden /> New plan
          </Button>
        }
      />
      <Async query={plans}>
        {(list) => (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <Card key={p.id} className="flex flex-col p-5 hover:border-slate-300 hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold">{p.name}</h2>
                    <p className="text-xs text-slate-500">code: {p.code}</p>
                  </div>
                  {p.is_public ? <Badge tone="info">Public</Badge> : <Badge>Hidden</Badge>}
                </div>
                <p className="mt-4 text-3xl font-semibold tabular-nums tracking-tight">
                  {p.monthly_price_paise ? money(p.monthly_price_paise) : 'Custom'}
                  {p.monthly_price_paise ? (
                    <span className="text-sm font-normal text-slate-500"> / month</span>
                  ) : null}
                </p>
                <dl className="mt-4 space-y-1.5 text-sm">
                  {(
                    [
                      ['Cars', p.max_vehicles],
                      ['Instructors', p.max_instructors],
                      ['Active learners', p.max_active_learners],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <dt className="text-slate-500">{k}</dt>
                      <dd className="font-medium tabular-nums">{limit(v)}</dd>
                    </div>
                  ))}
                </dl>
                <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
                  {FEATURES.map(([key, label]) => {
                    const on = p.features?.[key] === true;
                    return (
                      <li
                        key={key}
                        className={
                          on ? 'flex items-center gap-2' : 'flex items-center gap-2 text-slate-400'
                        }
                      >
                        {on ? (
                          <Check className="size-4 text-emerald-600" aria-label="Included" />
                        ) : (
                          <Minus className="size-4" aria-label="Not included" />
                        )}
                        {label}
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-auto flex items-center justify-between pt-5">
                  <span className="text-sm text-slate-500">
                    {schools.data
                      ? `${onPlan(p.code)} school${onPlan(p.code) === 1 ? '' : 's'}`
                      : ''}
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>
                    <Pencil className="size-3.5" aria-hidden /> Edit
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Async>
      {editing && (
        <PlanDialog
          plan={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

const blankToNull = (s: string): number | null => (s.trim() === '' ? null : Number(s));
const validLimit = (s: string) => s.trim() === '' || (/^\d+$/.test(s.trim()) && Number(s) > 0);

function PlanDialog({ plan, onClose }: { plan?: Plan; onClose: () => void }) {
  const [f, setF] = useState({
    code: plan?.code ?? '',
    name: plan?.name ?? '',
    price: plan?.monthly_price_paise != null ? String(plan.monthly_price_paise / 100) : '',
    cars: plan?.max_vehicles != null ? String(plan.max_vehicles) : '',
    instructors: plan?.max_instructors != null ? String(plan.max_instructors) : '',
    learners: plan?.max_active_learners != null ? String(plan.max_active_learners) : '',
    isPublic: plan?.is_public ?? true,
    sortOrder: String(plan?.sort_order ?? 10),
    features: Object.fromEntries(
      FEATURES.map(([k]) => [k, plan?.features?.[k] === true]),
    ) as Record<string, boolean>,
  });
  const set =
    (k: 'code' | 'name' | 'price' | 'cars' | 'instructors' | 'learners' | 'sortOrder') =>
    (v: string) =>
      setF((p) => ({ ...p, [k]: v }));
  const create = usePlatformSend<object>({ success: 'Plan added', path: '/platform/plans' });
  const update = usePlatformSend<{ id: string; body: object }>({
    success: 'Plan saved',
    method: 'patch',
    path: (v) => `/platform/plans/${v.id}`,
    body: (v) => v.body,
  });

  const price = f.price.trim() === '' ? null : toPaise(f.price);
  const okLimits = validLimit(f.cars) && validLimit(f.instructors) && validLimit(f.learners);
  const okPrice = f.price.trim() === '' || (price !== null && price > 0);
  const ok =
    f.name.trim().length >= 2 &&
    okLimits &&
    okPrice &&
    (plan || /^[a-z0-9_-]{2,30}$/.test(f.code.trim().toLowerCase()));

  const fields = () => ({
    name: f.name.trim(),
    monthlyPricePaise: price,
    maxVehicles: blankToNull(f.cars),
    maxInstructors: blankToNull(f.instructors),
    maxActiveLearners: blankToNull(f.learners),
    features: f.features,
    isPublic: f.isPublic,
    sortOrder: Number(f.sortOrder) || 0,
  });

  return (
    <Modal open onClose={onClose} title={plan ? `Edit ${plan.name}` : 'New plan'} wide>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (plan) update.mutate({ id: plan.id, body: fields() }, { onSuccess: onClose });
          else
            create.mutate(
              { code: f.code.trim().toLowerCase(), ...fields() },
              { onSuccess: onClose },
            );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Name" required value={f.name} onChange={set('name')} autoFocus />
          <TextField
            label="Code"
            required
            disabled={!!plan}
            hint={
              plan
                ? 'The code cannot change once schools use it.'
                : 'Lower-case letters, digits, - or _.'
            }
            value={f.code}
            onChange={set('code')}
          />
          <TextField
            label="Price per month (₹)"
            inputMode="decimal"
            hint="Leave empty for a custom price."
            value={f.price}
            onChange={set('price')}
          />
          <TextField
            label="Show order"
            inputMode="numeric"
            hint="Smaller numbers come first."
            value={f.sortOrder}
            onChange={set('sortOrder')}
          />
        </div>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">Limits</p>
          <p className="mb-2 text-xs text-slate-500">Leave a box empty for no limit.</p>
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
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-slate-700">Included</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {FEATURES.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={f.features[key] ?? false}
                  onChange={(e) =>
                    setF((p) => ({ ...p, features: { ...p.features, [key]: e.target.checked } }))
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.isPublic}
            onChange={(e) => setF((p) => ({ ...p, isPublic: e.target.checked }))}
          />
          Show this plan on the public sign-up page
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending || update.isPending} disabled={!ok}>
            {plan ? 'Save' : 'Add plan'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
