import { clsx } from 'clsx';
import { X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { humanize, money } from '@/lib/format';
import { AlertIcon, artFor, Illustration, SpinnerIcon, type ArtKind } from './art';

// ── buttons and fields ──────────────────────────────────────────────────────
/** What every text box, select and text area looks like. */
export const fieldClass =
  'min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 disabled:bg-slate-50 disabled:text-slate-500';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  size?: 'md' | 'sm';
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={clsx(
        'inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand/60 active:translate-y-px active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0 disabled:active:scale-100',
        size === 'md' ? 'min-h-11 px-4 text-sm' : 'min-h-9 px-3 text-sm',
        variant === 'primary' && 'bg-brand text-white shadow-sm hover:bg-brand/90',
        variant === 'secondary' &&
          'border border-slate-300 bg-white text-slate-900 shadow-sm hover:border-slate-400 hover:bg-slate-50',
        variant === 'ghost' && 'text-slate-700 hover:bg-slate-100 hover:text-slate-900',
        variant === 'danger' && 'bg-red-600 text-white shadow-sm hover:bg-red-700',
        className,
      )}
      {...rest}
    >
      {loading && <SpinnerIcon className="size-4" />}
      {children}
    </button>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string | null;
  hint?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium text-slate-700">
        {label}
      </label>
      {children(id)}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p role="alert" className="anim-slide-down flex items-start gap-1.5 text-xs text-red-600">
          <AlertIcon className="mt-px size-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input className={clsx(fieldClass, 'w-full placeholder:text-slate-400', className)} {...rest} />
  );
}

// ── surfaces ────────────────────────────────────────────────────────────────
export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <div
    className={clsx(
      'rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-[box-shadow,border-color,transform] duration-200',
      className,
    )}
  >
    {children}
  </div>
);

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions}
    </div>
  );
}

export const Spinner = ({ label = 'Loading' }: { label?: string }) => (
  <div
    role="status"
    className="anim-fade flex items-center justify-center gap-2.5 py-12 text-slate-500"
  >
    <SpinnerIcon className="size-5 text-brand" />
    <span className="text-sm">{label}</span>
  </div>
);

/** A grey block that breathes while real content is on its way. */
export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={clsx('anim-pulse rounded-md bg-slate-200/70', className)} />
);

export function EmptyState({
  title,
  hint,
  action,
  art,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  /** which drawing to show; chosen from the words when left out */
  art?: ArtKind;
}) {
  return (
    <div className="anim-fade-up flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
      <div className="anim-bob">
        <Illustration kind={art ?? artFor(`${title} ${hint ?? ''}`)} />
      </div>
      <p className="mt-1 font-medium text-slate-800">{title}</p>
      {hint && <p className="max-w-sm text-sm text-slate-500">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="anim-fade-up flex flex-col items-center gap-2 rounded-xl border border-red-200 bg-red-50/60 px-6 py-8 text-center"
    >
      <AlertIcon className="size-8 text-red-500" />
      <p className="text-sm text-red-800">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'info';
const TONES: Record<Tone, { chip: string; dot: string }> = {
  neutral: { chip: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  good: { chip: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  warn: { chip: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  bad: { chip: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
  info: { chip: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500' },
};
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => (
  <span
    className={clsx(
      'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium',
      TONES[tone].chip,
    )}
  >
    <span aria-hidden className={clsx('size-1.5 rounded-full', TONES[tone].dot)} />
    {children}
  </span>
);

/** One colour language for every status in the app. */
const STATUS_TONE: Record<string, Tone> = {
  active: 'good',
  paid: 'good',
  completed: 'good',
  verified: 'good',
  converted: 'good',
  passed: 'good',
  signed: 'good',
  issued: 'info',
  trialing: 'info',
  scheduled: 'info',
  in_progress: 'info',
  new: 'info',
  contacted: 'info',
  follow_up: 'warn',
  draft: 'neutral',
  upcoming: 'neutral',
  pending_review: 'warn',
  partially_paid: 'warn',
  due: 'warn',
  past_due: 'warn',
  on_hold: 'warn',
  prospect: 'neutral',
  overdue: 'bad',
  failed: 'bad',
  suspended: 'bad',
  cancelled: 'bad',
  void: 'bad',
  lost: 'bad',
  rejected: 'bad',
  expired: 'bad',
  no_show: 'bad',
  withdrawn: 'neutral',
};
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge tone={STATUS_TONE[status] ?? 'neutral'}>{humanize(status)}</Badge>
);

export const MoneyText = ({ paise, className }: { paise: number; className?: string }) => (
  <span className={clsx('tabular-nums', className)}>{money(paise)}</span>
);

export function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'bad' | 'good';
}) {
  return (
    <Card>
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</p>
      <p
        className={clsx(
          'mt-1.5 text-2xl font-semibold tabular-nums tracking-tight',
          tone === 'bad' && 'text-red-600',
          tone === 'good' && 'text-emerald-600',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

// ── dialog ──────────────────────────────────────────────────────────────────
/** A modal on the browser's own <dialog>: Escape closes it, focus stays inside, the page behind is inert. */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className={clsx(
        'm-auto max-h-[92vh] rounded-2xl border border-slate-200 p-0 shadow-xl backdrop:bg-slate-900/30 backdrop:backdrop-blur-[2px]',
        wide ? 'w-[min(44rem,calc(100vw-1rem))]' : 'w-[min(32rem,calc(100vw-2rem))]',
      )}
    >
      {open && (
        <div className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button
              aria-label="Close"
              onClick={onClose}
              className="group rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="size-5 transition-transform duration-200 group-hover:rotate-90" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
