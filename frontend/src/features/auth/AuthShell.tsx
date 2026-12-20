import type { ReactNode } from 'react';
import { LogoMark, RoadScene } from '@/components/art';

/** The sign-in and sign-up frame: the form on the left, a quiet drawing on the right (wide screens only). */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className={`anim-fade-up mx-auto w-full space-y-6 ${wide ? 'max-w-xl' : 'max-w-md'}`}>
          <div>
            <LogoMark className="size-11" />
            <h1 className="mt-4 text-2xl font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {children}
          {footer}
        </div>
      </section>
      <aside
        aria-hidden
        className="hidden border-l border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:items-center lg:justify-center lg:gap-8 lg:p-12"
      >
        <RoadScene className="w-full max-w-lg" />
        <div className="max-w-sm text-center">
          <p className="text-lg font-medium text-slate-900">
            Every lesson, learner and licence in one place.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Enquiries, schedules, cars and fees, kept simple for the whole school.
          </p>
        </div>
      </aside>
    </div>
  );
}
