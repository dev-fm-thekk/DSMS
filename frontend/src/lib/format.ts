import { formatINR } from '@dsms/shared';

/** ₹1,23,456 (Indian digit grouping), paise shown only when there are some. */
export const money = (paise: number): string => formatINR(paise);

const DEFAULT_TZ = 'Asia/Kolkata';

/** A date from the server. Postgres writes "2026-12-23 06:00:00+05:30": the space is turned into a T so every browser reads it. */
const toDate = (v: string | Date): Date =>
  v instanceof Date ? v : new Date(v.includes(' ') ? v.replace(' ', 'T') : v);

/** Formats a date, or shows nothing when the value is missing or not a date (never throws: one bad value must not blank a page). */
const safe = (v: string | Date | null | undefined, format: (d: Date) => string): string => {
  if (!v) return '';
  const d = toDate(v);
  return Number.isNaN(d.getTime()) ? '' : format(d);
};

export const formatDate = (iso: string | Date, tz = DEFAULT_TZ): string =>
  safe(iso, (d) =>
    new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: tz,
    }).format(d),
  );

export const formatTime = (iso: string | Date, tz = DEFAULT_TZ): string =>
  safe(iso, (d) =>
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: tz,
    }).format(d),
  );

export const formatDateTime = (iso: string | Date, tz = DEFAULT_TZ): string =>
  safe(iso, () => `${formatDate(iso, tz)}, ${formatTime(iso, tz)}`);

/** "27 AB 1234" style words: snake_case or kebab-case to "Snake case". */
const WORDS: Record<string, string> = {
  split_50_50: 'Half now, half before the test',
  full_upfront: 'All upfront',
  custom: 'Custom plan',
  before_dl_test: 'Before the driving test',
  before_ll_test: 'Before the learner test',
  on_enrollment: 'On enrollment',
  fixed_date: 'On a set date',
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  phone_call: 'Phone call',
  walk_in: 'Walk-in',
  pure_agent: 'Government fee',
  rto_test: 'RTO test',
};
export const humanize = (s: string): string => {
  if (WORDS[s]) return WORDS[s];
  const t = s
    .replaceAll(/[_-]+/g, ' ')
    .trim()
    .replaceAll(/\b(ll|dl|rto|gst|otp|puc)\b/g, (w) => w.toUpperCase());
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** How a payment was made, as people say it. */
export const methodLabel = (method: string): string =>
  ({
    upi: 'UPI',
    cash: 'Cash',
    card: 'Card',
    bank_transfer: 'Bank transfer',
    cheque: 'Cheque',
    online_gateway: 'Online',
  })[method] ?? humanize(method);

/** "1,250.50" typed in a box -> 125050 paise (null when it is not a number or is negative). */
export const toPaise = (rupees: string): number | null => {
  const n = Number(rupees.replaceAll(',', '').trim());
  return rupees.trim() !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
};
