import { useEffect, useState } from 'react';
import { GST_STATES, type TenantProfile, type Usage } from '@dsms/shared';
import { Async } from '@/components/Async';
import { SelectField, Tabs, TextField } from '@/components/forms';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { useSchoolAction } from '@/lib/hooks';
import { toast } from '@/lib/toast';
import { CameraCapture } from '@/components/CameraCapture';
import { useSchoolQuery, useTenant } from '@/features/tenant/TenantContext';
import { CoursesPage } from './CoursesPage';

type Tab = 'profile' | 'rules' | 'plan' | 'courses';

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>('profile');
  return (
    <>
      <PageHeader title="Settings" />
      <Tabs
        tabs={[
          { id: 'profile', label: 'School' },
          { id: 'courses', label: 'Courses and prices' },
          { id: 'rules', label: 'Booking and billing rules' },
          { id: 'plan', label: 'Plan and usage' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'profile' && <ProfileTab />}
      {tab === 'courses' && <CoursesPage />}
      {tab === 'rules' && <RulesTab />}
      {tab === 'plan' && <PlanTab />}
    </>
  );
}

function ProfileTab() {
  const q = useSchoolQuery<
    TenantProfile & { logoUrl: string | null; invoicePrefixEditable: boolean }
  >(['tenant-profile'], '/tenant-profile');
  return <Async query={q}>{(p) => <ProfileForm p={p} />}</Async>;
}

function ProfileForm({
  p,
}: {
  p: TenantProfile & { logoUrl: string | null; invoicePrefixEditable: boolean };
}) {
  const { slug } = useTenant();
  const [f, setF] = useState({
    displayName: p.displayName,
    legalName: p.legalName,
    gstin: p.gstin ?? '',
    stateCode: p.stateCode,
    address: p.address,
    city: p.city ?? '',
    pincode: p.pincode ?? '',
    phone: p.phone ?? '',
    email: p.email ?? '',
    brandColour: p.brandColour ?? '',
    invoicePrefix: p.invoicePrefix,
  });
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const save = useSchoolAction({
    success: 'Saved',
    refresh: [['tenant-profile'], ['setup-checklist'], ['me']],
  });
  const logo = useSchoolAction({ success: 'Logo updated', refresh: [['tenant-profile']] });
  return (
    <Card className="max-w-2xl">
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            method: 'patch',
            path: '/tenant-profile',
            body: {
              displayName: f.displayName.trim(),
              legalName: f.legalName.trim(),
              gstin: f.gstin.trim().toUpperCase() || null,
              stateCode: f.stateCode,
              address: f.address.trim(),
              city: f.city.trim() || null,
              pincode: f.pincode.trim() || null,
              phone: f.phone.trim() || null,
              email: f.email.trim() || null,
              brandColour: f.brandColour.trim() || null,
              ...(p.invoicePrefixEditable ? { invoicePrefix: f.invoicePrefix.trim() } : {}),
            },
          });
        }}
      >
        <TextField
          label="School name"
          required
          value={f.displayName}
          onChange={set('displayName')}
        />
        <TextField
          label="Legal name (on invoices)"
          required
          value={f.legalName}
          onChange={set('legalName')}
        />
        <TextField
          label="GSTIN"
          value={f.gstin}
          onChange={set('gstin')}
          hint="Leave blank if not registered for GST."
        />
        <SelectField label="State" value={f.stateCode} onChange={set('stateCode')}>
          {Object.entries(GST_STATES)
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([c, n]) => (
              <option key={c} value={c}>
                {n}
              </option>
            ))}
        </SelectField>
        <div className="sm:col-span-2">
          <TextField label="Address" required value={f.address} onChange={set('address')} />
        </div>
        <TextField label="City" value={f.city} onChange={set('city')} />
        <TextField label="PIN code" value={f.pincode} onChange={set('pincode')} />
        <TextField label="Phone" type="tel" value={f.phone} onChange={set('phone')} />
        <TextField label="Email" type="email" value={f.email} onChange={set('email')} />
        <TextField
          label="Brand colour"
          value={f.brandColour}
          onChange={set('brandColour')}
          hint="For example #1d4ed8"
        />
        <TextField
          label="Invoice prefix"
          value={f.invoicePrefix}
          onChange={set('invoicePrefix')}
          disabled={!p.invoicePrefixEditable}
          hint={p.invoicePrefixEditable ? undefined : 'Locked after the first invoice.'}
        />
        <div className="flex items-center gap-3 sm:col-span-2">
          {p.logoUrl && (
            <img
              src={fileUrlSafe(p.logoUrl, slug)}
              alt="School logo"
              className="h-12 rounded border border-slate-200"
            />
          )}
          <CameraCapture
            label={p.logoUrl ? 'Change logo' : 'Upload logo'}
            accept="image/*"
            busy={logo.isPending}
            onPicked={(b) => logo.mutate({ path: '/tenant-profile/logo', raw: b })}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}
const fileUrlSafe = (url: string, slug: string) =>
  url.startsWith('http') ? url : `/api/v1/public/schools/${slug}/logo`;

interface Setting {
  key: string;
  value: unknown;
  default: unknown;
  isDefault: boolean;
  description: string;
}

function RulesTab() {
  const q = useSchoolQuery<{ settings: Setting[] }>(['settings'], '/settings');
  return <Async query={q}>{(r) => <RulesForm settings={r.settings} />}</Async>;
}

function RulesForm({ settings }: { settings: Setting[] }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  useEffect(() => setVals({}), [settings]);
  const save = useSchoolAction({ success: 'Rules saved', refresh: [['settings']] });
  const shown = (s: Setting) =>
    vals[s.key] ?? (typeof s.value === 'object' ? JSON.stringify(s.value) : String(s.value));
  const changed = settings.filter((s) => vals[s.key] !== undefined);

  const parse = (s: Setting, raw: string): unknown => {
    if (typeof s.default === 'boolean') return raw === 'true';
    if (typeof s.default === 'number') return Number(raw);
    if (typeof s.default === 'object') return JSON.parse(raw);
    return raw;
  };
  return (
    <Card className="max-w-3xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            save.mutate({
              method: 'patch',
              path: '/settings',
              body: {
                values: Object.fromEntries(changed.map((s) => [s.key, parse(s, vals[s.key]!)])),
              },
            });
          } catch {
            toast.fail('One of the values is not written correctly.');
          }
        }}
      >
        <ul className="divide-y divide-slate-100">
          {settings.map((s) => (
            <li key={s.key} className="grid items-center gap-2 py-3 sm:grid-cols-[1fr_12rem]">
              <div>
                <p className="text-sm font-medium">{s.key}</p>
                <p className="text-xs text-slate-500">{s.description}</p>
              </div>
              {typeof s.default === 'boolean' ? (
                <select
                  aria-label={s.key}
                  className="min-h-11 rounded-lg border border-slate-300 px-2"
                  value={shown(s)}
                  onChange={(e) => setVals((v) => ({ ...v, [s.key]: e.target.value }))}
                >
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : (
                <input
                  aria-label={s.key}
                  className="min-h-11 rounded-lg border border-slate-300 px-3"
                  value={shown(s)}
                  onChange={(e) => setVals((v) => ({ ...v, [s.key]: e.target.value }))}
                />
              )}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex items-center gap-3">
          <Button type="submit" disabled={changed.length === 0} loading={save.isPending}>
            Save changes
          </Button>
          {changed.length > 0 && (
            <span className="text-sm text-slate-500">{changed.length} changed</span>
          )}
        </div>
      </form>
    </Card>
  );
}

function PlanTab() {
  const q = useSchoolQuery<Usage>(['usage'], '/usage');
  return (
    <Async query={q}>
      {(u) => (
        <div className="max-w-xl space-y-3">
          <Card>
            <p className="font-medium">
              {u.plan.name} plan{' '}
              <Badge tone={u.status === 'active' ? 'good' : 'warn'}>{u.status}</Badge>
            </p>
            {u.trialEndsAt && (
              <p className="text-sm text-slate-600">
                Free trial ends {formatDate(u.trialEndsAt)} ({u.trialDaysLeft} days left).
              </p>
            )}
            <ul className="mt-3 space-y-2 text-sm">
              {(
                [
                  ['Vehicles', u.usage.vehicles, u.limits.maxVehicles],
                  ['Instructors', u.usage.instructors, u.limits.maxInstructors],
                  ['Active learners', u.usage.activeLearners, u.limits.maxActiveLearners],
                ] as const
              ).map(([label, used, max]) => (
                <li key={label}>
                  <div className="flex justify-between">
                    <span>{label}</span>
                    <span>
                      {used} of {max ?? 'no limit'}
                    </span>
                  </div>
                  {max && (
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div
                        className={`anim-grow h-1.5 rounded-full ${used >= max ? 'bg-red-500' : 'bg-brand'}`}
                        style={{ width: `${Math.min(100, (100 * used) / max)}%` }}
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <p className="text-sm font-medium">Included features</p>
            <ul className="mt-1 text-sm text-slate-600">
              {Object.entries(u.features).map(([k, on]) => (
                <li key={k}>
                  {on ? '✓' : '✗'} {k.replaceAll('_', ' ')}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">
              To change plan, contact us. Plans are billed manually for now.
            </p>
          </Card>
        </div>
      )}
    </Async>
  );
}
