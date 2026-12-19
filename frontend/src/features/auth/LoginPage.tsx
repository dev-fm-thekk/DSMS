import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button, Card, Field, Input } from '@/components/ui';
import { loginWithPassword, requestOtp, verifyOtp } from '@/lib/auth';
import { errorText } from '@/lib/query';
import { useSession } from '@/lib/session';
import { clsx } from 'clsx';

type Mode = 'staff' | 'phone';

export function LoginPage() {
  const status = useSession((s) => s.status);
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>('staff');
  if (status === 'signed_in') return <Navigate to="/" replace />;

  const done = () => void navigate('/', { replace: true });

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-5 p-5">
      <div className="text-center">
        <img src="/icon.svg" alt="" className="mx-auto size-14" />
        <h1 className="mt-3 text-2xl font-semibold">Driving School</h1>
        <p className="text-sm text-slate-500">Sign in to your school</p>
      </div>
      <Card className="space-y-4">
        <div
          role="tablist"
          aria-label="Sign-in method"
          className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium"
        >
          {(
            [
              ['staff', 'Email and password'],
              ['phone', 'Phone and code'],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={clsx(
                'min-h-10 rounded-md',
                mode === m ? 'bg-white shadow-sm' : 'text-slate-600',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === 'staff' ? <PasswordForm onDone={done} /> : <PhoneForm onDone={done} />}
      </Card>
      <p className="text-center text-sm text-slate-600">
        Running a driving school?{' '}
        <Link to="/signup" className="text-brand underline">
          Start your free trial
        </Link>
      </p>
    </div>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await loginWithPassword(email.trim(), password);
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Email">
        {(id) => (
          <Input
            id={id}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <Field label="Password" error={error}>
        {(id) => (
          <Input
            id={id}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <Button type="submit" loading={busy} className="w-full">
        Sign in
      </Button>
    </form>
  );
}

function PhoneForm({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await requestOtp(phone.trim());
      setSent(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await verifyOtp(phone.trim(), code.trim());
      onDone();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!sent) {
    return (
      <form onSubmit={send} className="space-y-3">
        <Field label="Mobile number" hint="We will text you a 6-digit code." error={error}>
          {(id) => (
            <Input
              id={id}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98765 43210"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" loading={busy} className="w-full">
          Send code
        </Button>
      </form>
    );
  }
  return (
    <form onSubmit={verify} className="space-y-3">
      <Field label={`Code sent to ${phone}`} error={error}>
        {(id) => (
          <Input
            id={id}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="text-center text-xl tracking-[0.4em]"
          />
        )}
      </Field>
      <Button type="submit" loading={busy} className="w-full">
        Verify and sign in
      </Button>
      <button
        type="button"
        className="w-full text-sm text-slate-600 underline"
        onClick={() => {
          setSent(false);
          setCode('');
          setError(null);
        }}
      >
        Use a different number
      </button>
    </form>
  );
}
