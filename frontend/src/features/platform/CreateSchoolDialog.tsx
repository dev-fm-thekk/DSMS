import { useEffect, useState } from 'react';
import { GST_STATES } from '@dsms/shared';
import { SelectField, TextField } from '@/components/forms';
import { Button, Modal } from '@/components/ui';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { usePlatformSend } from './useAction';
import { usePlans } from './platform';

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, 40);

/** "Roadstar Motor Training" -> "RMT": a starting point for the invoice prefix, which the operator can change. */
const prefixFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!)
    .join('')
    .replaceAll(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4);

const blank = (s: string): string | undefined => s.trim() || undefined;

/** Add a school from the platform side: its details, its plan, and who owns it. */
export function CreateSchoolDialog({ onClose }: { onClose: () => void }) {
  const plans = usePlans();
  const [f, setF] = useState({
    name: '',
    slug: '',
    legalName: '',
    stateCode: '27',
    address: '',
    city: '',
    pincode: '',
    phone: '',
    email: '',
    prefix: '',
    planCode: 'starter',
    status: 'trialing',
    starterTemplates: true,
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [prefixTouched, setPrefixTouched] = useState(false);
  const [slugOk, setSlugOk] = useState<boolean | null>(null);
  const set = (k: keyof typeof f) => (v: string) =>
    setF((p) => ({
      ...p,
      [k]: v,
      ...(k === 'name' && !slugTouched ? { slug: toSlug(v) } : {}),
      ...(k === 'name' && !prefixTouched ? { prefix: prefixFor(v) } : {}),
    }));

  useEffect(() => {
    setSlugOk(null);
    if (f.slug.length < 3) return;
    const t = setTimeout(() => {
      api
        .get<{ available: boolean }>('/public/slug-available', { slug: f.slug })
        .then((r) => setSlugOk(r.available))
        .catch(() => setSlugOk(null));
    }, 350);
    return () => clearTimeout(t);
  }, [f.slug]);

  const create = usePlatformSend<object>({ success: 'School created', path: '/platform/tenants' });
  const ownerOk = f.ownerName.trim().length >= 2 && (f.ownerPhone.trim() || f.ownerEmail.trim());

  return (
    <Modal open onClose={onClose} title="New school" wide>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate(
            {
              slug: f.slug,
              name: f.name.trim(),
              planCode: f.planCode,
              status: f.status,
              starterTemplates: f.starterTemplates,
              profile: {
                legalName: f.legalName.trim() || f.name.trim(),
                stateCode: f.stateCode,
                address: f.address.trim(),
                city: blank(f.city),
                pincode: blank(f.pincode),
                phone: blank(f.phone),
                email: blank(f.email),
                invoicePrefix: f.prefix.trim(),
              },
              owner: {
                fullName: f.ownerName.trim(),
                phone: blank(f.ownerPhone),
                email: blank(f.ownerEmail),
              },
            },
            { onSuccess: onClose },
          );
        }}
      >
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">The school</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="School name"
              required
              value={f.name}
              onChange={set('name')}
              autoFocus
            />
            <TextField
              label="Address on this site"
              required
              value={f.slug}
              onChange={(v) => {
                setSlugTouched(true);
                set('slug')(toSlug(v));
              }}
              hint={
                slugOk === null
                  ? `${window.location.host}/t/${f.slug || 'school-name'}`
                  : slugOk
                    ? 'That address is free.'
                    : undefined
              }
              error={slugOk === false ? 'That address is taken. Try another.' : null}
            />
            <TextField
              label="Legal name (on invoices)"
              hint="Left blank, the school name is used."
              value={f.legalName}
              onChange={set('legalName')}
            />
            <TextField
              label="Invoice prefix"
              required
              maxLength={8}
              value={f.prefix}
              onChange={(v) => {
                setPrefixTouched(true);
                set('prefix')(v.toUpperCase());
              }}
            />
            <SelectField label="State" value={f.stateCode} onChange={set('stateCode')}>
              {Object.entries(GST_STATES).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </SelectField>
            <TextField label="City" value={f.city} onChange={set('city')} />
            <TextField
              label="Street address"
              required
              value={f.address}
              onChange={set('address')}
            />
            <TextField
              label="PIN code"
              inputMode="numeric"
              maxLength={6}
              value={f.pincode}
              onChange={set('pincode')}
            />
            <TextField label="School phone" type="tel" value={f.phone} onChange={set('phone')} />
            <TextField label="School email" type="email" value={f.email} onChange={set('email')} />
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Plan</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Plan" value={f.planCode} onChange={set('planCode')}>
              {(
                plans.data ?? [{ code: 'starter', name: 'Starter', monthly_price_paise: null }]
              ).map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                  {p.monthly_price_paise ? ` (${money(p.monthly_price_paise)}/month)` : ''}
                </option>
              ))}
            </SelectField>
            <SelectField label="Starts as" value={f.status} onChange={set('status')}>
              <option value="trialing">On a free trial</option>
              <option value="active">Paying from day one</option>
            </SelectField>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.starterTemplates}
              onChange={(e) => setF((p) => ({ ...p, starterTemplates: e.target.checked }))}
            />
            Add the starter courses, prices and settings
          </label>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">The owner</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Owner's name"
              required
              value={f.ownerName}
              onChange={set('ownerName')}
            />
            <span />
            <TextField
              label="Owner's mobile"
              type="tel"
              hint="Phone or email is needed, so they can sign in."
              value={f.ownerPhone}
              onChange={set('ownerPhone')}
            />
            <TextField
              label="Owner's email"
              type="email"
              value={f.ownerEmail}
              onChange={set('ownerEmail')}
            />
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={create.isPending}
            disabled={!ownerOk || slugOk === false || f.slug.length < 3 || !f.prefix.trim()}
          >
            Create school
          </Button>
        </div>
      </form>
    </Modal>
  );
}
