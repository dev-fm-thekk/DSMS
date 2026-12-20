import { clsx } from 'clsx';

/*
 * The app's own small drawings: one line weight, one neutral, one accent (the school's brand colour).
 * They are decoration only, so every one is hidden from screen readers.
 */
const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

/** The product's mark: a steering wheel in a rounded square, in the school's brand colour. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" className="fill-brand" />
      <g stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none">
        <circle cx="16" cy="16" r="8" />
        <circle cx="16" cy="16" r="2" />
        <path d="M16 8v6M8.6 18.2l5.6-1.6M23.4 18.2l-5.6-1.6" />
      </g>
    </svg>
  );
}

/** A school's first letter on a brand-coloured tile. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const letter = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <span
      aria-hidden
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-lg bg-brand font-semibold text-white',
        className ?? 'size-8 text-sm',
      )}
    >
      {letter}
    </span>
  );
}

export function SpinnerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={clsx('animate-spin', className)} aria-hidden>
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        opacity=".18"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A tick that draws itself. */
export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle
        cx="12"
        cy="12"
        r="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity=".4"
      />
      <path
        d="M7.5 12.5l3 3 6-6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="anim-draw"
      />
    </svg>
  );
}

export function AlertIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle
        cx="12"
        cy="12"
        r="10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        opacity=".4"
      />
      <path
        d="M12 7.5v5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className="anim-draw"
      />
      <circle cx="12" cy="16.4" r="1.1" fill="currentColor" />
    </svg>
  );
}

export type ArtKind = 'inbox' | 'calendar' | 'people' | 'car' | 'receipt' | 'search';

/** Pick a drawing from what the empty box says it is missing. */
export function artFor(text: string): ArtKind {
  const t = text.toLowerCase();
  if (/message|inbox|notification|alert/.test(t)) return 'inbox';
  if (/lesson|schedule|day|book|class|leave|test|calendar|slot|time/.test(t)) return 'calendar';
  if (/learner|enquir|people|instructor|parent|guardian|student|user|team|school/.test(t))
    return 'people';
  if (/vehicle|car\b|cars\b|fleet|breakdown|fuel|service/.test(t)) return 'car';
  if (/invoice|payment|bill|due|receipt|payroll|pay\b|fine|owe|revenue|money/.test(t))
    return 'receipt';
  if (/found|match|result|search/.test(t)) return 'search';
  return 'inbox';
}

/** A small line drawing for an empty box. */
export function Illustration({ kind, className }: { kind: ArtKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 96"
      className={clsx('text-slate-300', className ?? 'h-24 w-auto')}
      aria-hidden
      {...LINE}
    >
      {kind === 'inbox' && (
        <>
          <path d="M20 56 32 28h56l12 28v18a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4Z" />
          <path d="M20 56h24a6 6 0 0 0 6 6h20a6 6 0 0 0 6-6h24" />
          <path d="M92 12v10M87 17h10" className="stroke-brand" />
          <path d="M48 40h24" />
        </>
      )}
      {kind === 'calendar' && (
        <>
          <rect x="20" y="20" width="80" height="60" rx="8" />
          <path d="M20 36h80M38 14v12M82 14v12" />
          <circle cx="40" cy="50" r="2" />
          <circle cx="60" cy="50" r="2" />
          <circle cx="80" cy="50" r="2" />
          <circle cx="40" cy="64" r="2" />
          <circle cx="60" cy="64" r="2" className="fill-brand stroke-brand" />
          <circle cx="80" cy="64" r="2" />
        </>
      )}
      {kind === 'people' && (
        <>
          <circle cx="48" cy="38" r="12" />
          <path d="M26 78a22 22 0 0 1 44 0" />
          <circle cx="82" cy="44" r="9" />
          <path d="M66 78a16 16 0 0 1 32 0" />
          <circle cx="98" cy="22" r="3" className="stroke-brand" />
        </>
      )}
      {kind === 'car' && (
        <>
          <path d="M10 66v-8q0-4 4-5l14-3 10-14q2-3 6-3h36q4 0 6 3l10 14 14 3q4 1 4 5v8q0 3-3 3H13q-3 0-3-3Z" />
          <path d="M60 33v17M28 50h64" />
          <circle cx="34" cy="69" r="8" className="fill-white" />
          <circle cx="86" cy="69" r="8" className="fill-white" />
          <circle cx="34" cy="69" r="2.5" />
          <circle cx="86" cy="69" r="2.5" />
          <path d="M104 57h5" className="stroke-brand" />
          <path d="M4 82h112" strokeDasharray="6 8" />
        </>
      )}
      {kind === 'receipt' && (
        <>
          <path d="M32 14h56v66l-7-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5Z" />
          <path d="M44 32h32M44 44h32M44 56h20" />
          <circle cx="90" cy="68" r="12" className="fill-white stroke-brand" />
          <path d="m84.5 68 4 4 7-8" className="stroke-brand" />
        </>
      )}
      {kind === 'search' && (
        <>
          <circle cx="52" cy="44" r="22" />
          <path d="m68 60 22 22" />
          <path d="M42 44h20" className="stroke-brand" />
        </>
      )}
    </svg>
  );
}

/** The sign-in page's picture: a car on a road that keeps moving. */
export function RoadScene({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 340" className={clsx('text-slate-400', className)} aria-hidden {...LINE}>
      <circle cx="388" cy="70" r="26" className="stroke-brand" />
      <path d="M60 96h64M76 110h40" opacity=".7" />
      <path d="M262 62h72M280 76h44" opacity=".7" />
      {/* hills */}
      <path d="M0 214q60-52 130-18t130-6q70 34 130-8t90 18" />
      {/* trees */}
      <g>
        <path d="M70 232v-34" />
        <circle cx="70" cy="184" r="16" />
        <path d="M410 232v-28" />
        <circle cx="410" cy="192" r="13" />
      </g>
      {/* the road */}
      <path d="M0 232h480" />
      <path d="M0 300h480" />
      <path d="M0 266h480" strokeDasharray="24 24" className="anim-road" />
      {/* the car, gently bobbing */}
      <g className="anim-bob" style={{ transformOrigin: '240px 232px' }}>
        <path
          d="M156 226v-18q0-8 8-10l30-7 22-30q4-5 11-5h74q7 0 11 5l22 30 30 7q8 2 8 10v18q0 6-6 6H162q-6 0-6-6Z"
          className="fill-white"
        />
        <path d="M268 156v38M194 191h152" />
        <circle cx="208" cy="232" r="17" className="fill-white" />
        <circle cx="332" cy="232" r="17" className="fill-white" />
        <circle cx="208" cy="232" r="5" />
        <circle cx="332" cy="232" r="5" />
        <path d="M366 204h12" className="stroke-brand" />
      </g>
    </svg>
  );
}
