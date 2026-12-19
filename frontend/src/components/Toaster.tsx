import { clsx } from 'clsx';
import { useToasts } from '@/lib/toast';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-md flex-col gap-2"
    >
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={clsx(
            'pointer-events-auto rounded-lg px-4 py-3 text-left text-sm text-white shadow-lg',
            t.tone === 'good' ? 'bg-emerald-700' : 'bg-red-700',
          )}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}
