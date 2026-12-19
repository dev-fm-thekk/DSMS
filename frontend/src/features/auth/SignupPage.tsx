import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { GST_STATES } from '@dsms/shared';
import { SelectField, TextField } from '@/components/forms';
import { Button, Card } from '@/components/ui';
import { api } from '@/lib/api';
import { signupSchool } from '@/lib/auth';
import { money } from '@/lib/format';
import { errorText } from '@/lib/query';
import { useSession } from '@/lib/session';

interface Plan {
  code: string;
  name: string;
  monthlyPricePaise: number | null;
  maxVehicles: number | null;
  maxInstructors: number | null;
  maxActiveLearners: number | null;
}

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
    .slice(0, 40);

/** Start a school: its details, then the owner's phone and code. The school opens with a free trial. */
export function SignupPage() {
  const status = useSession((s) => s.status);
  const navigate = useNavigate();
  const plans = useQuery({
    queryKey: ['public-plans'],
    queryFn: () => api.get<{ plans: Plan[] }>('/public/plans'),
  });
  const [f, setF] = useState({
    name: '',
    slug: '',
    stateCode: '27',
    address: '',
    city: '',
    owner: '',
    phone: '',
    code: '',
    email: '',
    password: '',
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugOk, setSlugOk] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) =>
    setF((p) => ({ ...p, [k]: v, ...(k === 'name' && !slugTouched ? { slug: toSlug(v) } : {}) }));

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

  if (status === 'signed_in') return <Navigate to="/" replace />;

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      await api.post('/public/signup/otp', { phone: f.phone.trim() });
      setSent(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const slug = await signupSchool({
        phone: f.phone.trim(),
        code: f.code,
        owner: {
          fullName: f.owner.trim(),
          email: f.email.trim() || undefined,
          password: f.password || undefined,
        },
        school: {
          name: f.name.trim(),
          slug: f.slug,
          stateCode: f.stateCode,
          address: f.address.trim(),
          city: f.city.trim() || undefined,
        },
      });
      void navigate(`/t/${slug}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-xl space-y-5 p-5">
      <div className="text-center">
        <img src="/icon.svg" alt="" className="mx-auto size-14" />
        <h1 className="mt-3 text-2xl font-semibold">Start your driving school</h1>
        <p className="text-sm text-slate-500">Free 14-day trial. No card needed.</p>
      </div>
      <Card>
        <form className="space-y-3" onSubmit={(e) => void submit(e)}>
          <h2 className="font-medium">Your school</h2>
          <TextField label="School name" required value={f.name} onChange={set('name')} />
          <TextField
            label="Your school's address on this site"
            required
            value={f.slug}
            onChange={(v) => {
              setSlugTouched(true);
              set('slug')(toSlug(v));
            }}
            hint={
              slugOk === null
                ? `${window.location.host}/t/${f.slug || 'your-school'}`
                : slugOk
                  ? `${window.location.host}/t/${f.slug} is free`
                  : 'That address is taken. Try another.'
            }
            error={slugOk === false ? 'Taken' : null}
          />
          <SelectField label="State" value={f.stateCode} onChange={set('stateCode')}>
            {Object.entries(GST_STATES).map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </SelectField>
          <TextField label="Street address" required value={f.address} onChange={set('address')} />
          <TextField label="City" value={f.city} onChange={set('city')} />
          <h2 className="pt-2 font-medium">You, the owner</h2>
          <TextField
            label="Your name"
            required
            value={f.owner}
            onChange={set('owner')}
            autoComplete="name"
          />
          <div className="flex items-end gap-2">
            <TextField
              label="Mobile number"
              type="tel"
              required
              value={f.phone}
              onChange={set('phone')}
              autoComplete="tel"
              className="flex-1"
            />
            <Button
              variant="secondary"
              loading={busy && !sent}
              onClick={() => void sendCode()}
              disabled={f.phone.trim().length < 10}
            >
              {sent ? 'Send again' : 'Send code'}
            </Button>
          </div>
          {sent && (
            <TextField
              label="Code from the text message"
              inputMode="numeric"
              maxLength={6}
              required
              value={f.code}
              onChange={set('code')}
            />
          )}
          <TextField
            label="Email (optional, to sign in with a password)"
            type="email"
            value={f.email}
            onChange={set('email')}
          />
          {f.email && (
            <TextField
              label="Password (at least 10 characters)"
              type="password"
              minLength={10}
              value={f.password}
              onChange={set('password')}
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="w-full"
            loading={busy && sent}
            disabled={!sent || f.code.length !== 6 || slugOk === false}
          >
            Create my school
          </Button>
        </form>
      </Card>
      {plans.data && (
        <Card>
          <h2 className="mb-2 font-medium">Plans after the trial</h2>
          <ul className="space-y-1 text-sm">
            {plans.data.plans.map((p) => (
              <li key={p.code} className="flex justify-between gap-2">
                <span className="font-medium">{p.name}</span>
                <span className="text-slate-600">
                  {p.monthlyPricePaise ? `${money(p.monthlyPricePaise)}/month` : 'Talk to us'} ·{' '}
                  {p.maxVehicles ?? 'any number of'} vehicles
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="text-center text-sm">
        <Link className="text-brand underline" to="/login">
          I already have an account
        </Link>
      </p>
    </div>
  );
}
