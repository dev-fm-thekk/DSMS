import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button, Card, Field, Input } from '@/components/ui';
import { AuthShell } from './AuthShell';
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
    <AuthShell
      title="Driving School"
      subtitle="Sign in to your school"
      footer={
        <p className="text-sm text-slate-600">
          Running a driving school?{' '}
          <Link to="/signup" className="font-medium text-brand underline-offset-4 hover:underline">
            Start your free trial
          </Link>
        </p>
      }
    >
      <Card className="space-y-5 p-5">
        <div
          role="tablist"
          aria-label="Sign-in method"
          className="relative grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium"
        >
          <span
            aria-hidden
            className={clsx(
              'absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-white shadow-sm transition-transform duration-200 ease-out',
              mode === 'phone' && 'translate-x-full',
            )}
          />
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
                'relative z-10 min-h-10 rounded-md transition-colors duration-150',
                mode === m ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800',
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <div key={mode} className="anim-fade">
          {mode === 'staff' ? <PasswordForm onDone={done} /> : <PhoneForm onDone={done} />}
        </div>
      </Card>
    </AuthShell>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reveal, setReveal] = useState(false);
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
          <div className="relative">
            <Input
              id={id}
              type={reveal ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-11"
            />
            <button
              type="button"
              aria-label={reveal ? 'Hide password' : 'Show password'}
              aria-pressed={reveal}
              onClick={() => setReveal((r) => !r)}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-400 transition-colors hover:text-slate-700"
            >
              {reveal ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          </div>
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
            className="text-center text-2xl font-medium tracking-[0.5em]"
          />
        )}
      </Field>
      <Button type="submit" loading={busy} className="w-full">
        Verify and sign in
      </Button>
      <button
        type="button"
        className="w-full text-sm text-slate-600 underline-offset-4 transition-colors hover:text-slate-900 hover:underline"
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
