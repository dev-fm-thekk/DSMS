import { formatINR } from '@dsms/shared';

/** ₹1,23,456 (Indian digit grouping), paise shown only when there are some. */
export const money = (paise: number): string => formatINR(paise);

const DEFAULT_TZ = 'Asia/Kolkata';

export const formatDate = (iso: string | Date, tz = DEFAULT_TZ): string =>
  new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: tz }).format(new Date(iso));

export const formatTime = (iso: string | Date, tz = DEFAULT_TZ): string =>
  new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz }).format(new Date(iso));

export const formatDateTime = (iso: string | Date, tz = DEFAULT_TZ): string => `${formatDate(iso, tz)}, ${formatTime(iso, tz)}`;

/** "27 AB 1234" style words: snake_case or kebab-case to "Snake case". */
export const humanize = (s: string): string => {
  const t = s.replaceAll(/[_-]+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** How a payment was made, as people say it. */
export const methodLabel = (method: string): string =>
  ({ upi: 'UPI', cash: 'Cash', card: 'Card', bank_transfer: 'Bank transfer', cheque: 'Cheque', online_gateway: 'Online' })[method] ?? humanize(method);

