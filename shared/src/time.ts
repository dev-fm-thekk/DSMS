/**
 * Time helpers. Rules (PLAN.md §5.3):
 *  - Store instants as `timestamptz` (UTC).
 *  - Business rules ("tomorrow", operating hours, financial year) are computed in the TENANT's timezone,
 *    default `Asia/Kolkata`. Never use the server's local timezone.
 * Implemented with Intl so there is no dependency; DST-safe for any IANA zone.
 */

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export interface ZonedParts {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
  hour: number; // 0–23
  minute: number;
  second: number;
  /** ISO weekday: 1 = Monday … 7 = Sunday */
  isoWeekday: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Wall-clock parts of an instant in a timezone. */
export function zonedParts(instant: Date, timeZone: string = DEFAULT_TIMEZONE): ZonedParts {
  const parts = formatter(timeZone).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    isoWeekday: WEEKDAYS[get('weekday')] ?? 1,
  };
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** 'YYYY-MM-DD' of the instant in the timezone (the "business date"). */
export function businessDate(instant: Date, timeZone: string = DEFAULT_TIMEZONE): string {
  const p = zonedParts(instant, timeZone);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** 'HH:MM' wall-clock time of the instant in the timezone. */
export function wallClock(instant: Date, timeZone: string = DEFAULT_TIMEZONE): string {
  const p = zonedParts(instant, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Offset (ms) of the timezone from UTC at the given instant. */
function offsetMs(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Convert a wall-clock time in a timezone to the UTC instant. `date` = 'YYYY-MM-DD', `time` = 'HH:MM'. */
export function zonedToUtc(date: string, time: string, timeZone: string = DEFAULT_TIMEZONE): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const naive = Date.UTC(y, m - 1, d, hh, mm, 0);
  // Two-pass correction handles DST transitions.
  let guess = naive - offsetMs(new Date(naive), timeZone);
  guess = naive - offsetMs(new Date(guess), timeZone);
  return new Date(guess);
}

/** UTC range [start, end) covering the whole business day. */
export function dayRange(
  date: string,
  timeZone: string = DEFAULT_TIMEZONE,
): { start: Date; end: Date } {
  return {
    start: zonedToUtc(date, '00:00', timeZone),
    end: zonedToUtc(addDays(date, 1), '00:00', timeZone),
  };
}

/** Add days to a 'YYYY-MM-DD' string (calendar arithmetic, timezone independent). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Add calendar months, clamping the day (31 Aug + 6 months = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${pad(ny, 4)}-${pad(nm)}-${pad(Math.min(d, lastDay))}`;
}

/** Whole days from a to b (b − a), both 'YYYY-MM-DD'. */
export function diffDays(a: string, b: string): number {
  const ms = (s: string) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

/** Indian financial year of a business date: '2026-04-01' → '2026-27', '2027-03-31' → '2026-27'. */
export function financialYear(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const start = m >= 4 ? y : y - 1;
  return `${start}-${pad((start + 1) % 100)}`;
}

// ── Slots ───────────────────────────────────────────────────────────────────

export interface Slot {
  start: Date;
  end: Date;
}

/**
 * Candidate lesson slots for a business date: every `stepMinutes` inside operating hours where
 * start + duration still ends by closing time.
 */
export function candidateSlots(args: {
  date: string;
  timeZone?: string;
  openTime: string; // 'HH:MM'
  closeTime: string;
  durationMinutes: number;
  stepMinutes: number;
}): Slot[] {
  const tz = args.timeZone ?? DEFAULT_TIMEZONE;
  const open = zonedToUtc(args.date, args.openTime, tz).getTime();
  const close = zonedToUtc(args.date, args.closeTime, tz).getTime();
  const step = args.stepMinutes * 60_000;
  const dur = args.durationMinutes * 60_000;
  const slots: Slot[] = [];
  for (let t = open; t + dur <= close; t += step) {
    slots.push({ start: new Date(t), end: new Date(t + dur) });
  }
  return slots;
}

/** Do two half-open ranges [aStart, aEnd) and [bStart, bEnd) overlap? */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Hours between now and a lesson start; used by the late-cancellation rule. */
export function hoursUntil(target: Date, now: Date = new Date()): number {
  return (target.getTime() - now.getTime()) / 3_600_000;
}

/** Late cancellation: cancelled less than `cutoffHours` before the start (PLAN.md §7.4). */
export function isLateCancellation(
  startsAt: Date,
  cancelledAt: Date = new Date(),
  cutoffHours = 3,
): boolean {
  return hoursUntil(startsAt, cancelledAt) < cutoffHours;
}

/** Whole years between a date of birth and a business date (both 'YYYY-MM-DD'). */
export function ageInYears(dateOfBirth: string, today: string): number {
  const [by, bm, bd] = dateOfBirth.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}
