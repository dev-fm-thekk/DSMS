import { clsx } from 'clsx';
import { useEffect, useRef } from 'react';
import { AlertIcon, CheckIcon } from './art';
import { useToasts } from '@/lib/toast';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  const box = useRef<HTMLDivElement>(null);

  // A message must be readable even when a dialog is open. Dialogs live in the browser's top layer, so this box does
  // too, and is put back on top each time a new message arrives. Older browsers just show it as a fixed box.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof el.showPopover !== 'function') return;
    try {
      if (el.matches(':popover-open')) el.hidePopover();
      el.showPopover();
    } catch {
      /* no popover support: the fixed box below still shows */
    }
  }, [toasts.length]);

  return (
    <div
      ref={box}
      popover="manual"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-3 bottom-auto z-[60] m-0 mx-auto flex w-full max-w-md flex-col gap-2 overflow-visible border-0 bg-transparent p-0"
    >
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={clsx(
            'anim-slide-down pointer-events-auto flex items-start gap-2.5 rounded-xl border bg-white px-4 py-3 text-left text-sm text-slate-900 shadow-xl',
            t.tone === 'good' ? 'border-emerald-200' : 'border-red-200',
          )}
        >
          {t.tone === 'good' ? (
            <CheckIcon className="mt-px size-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertIcon className="mt-px size-5 shrink-0 text-red-600" />
          )}
          <span>{t.text}</span>
        </button>
      ))}
    </div>
  );
}
