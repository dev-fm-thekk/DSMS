import { clsx } from 'clsx';
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { Field, fieldClass, Input } from './ui';

const base = fieldClass;

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={clsx(base, className)} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={clsx(base, 'py-2', className)} {...rest} />;
}

/** A labelled text input: `<TextField label="Name" value=… onChange={set('name')} />` */
export function TextField({
  label,
  error,
  hint,
  onChange,
  ...rest
}: { label: string; error?: string | null; hint?: string; onChange: (v: string) => void } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange'
>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id) => <Input id={id} onChange={(e) => onChange(e.target.value)} {...rest} />}
    </Field>
  );
}

export function SelectField({
  label,
  error,
  hint,
  value,
  onChange,
  children,
  ...rest
}: {
  label: string;
  error?: string | null;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(id) => (
        <Select
          id={id}
          className="w-full"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
        >
          {children}
        </Select>
      )}
    </Field>
  );
}

export function TextareaField({
  label,
  error,
  value,
  onChange,
  ...rest
}: { label: string; error?: string | null; value: string; onChange: (v: string) => void } & Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  'onChange' | 'value'
>) {
  return (
    <Field label={label} error={error}>
      {(id) => (
        <Textarea
          id={id}
          className="w-full"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          {...rest}
        />
      )}
    </Field>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="tablist"
      className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200"
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={clsx(
            '-mb-px min-h-10 shrink-0 border-b-2 px-3 text-sm font-medium transition-colors duration-150',
            value === t.id
              ? 'border-brand text-brand'
              : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
