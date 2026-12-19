import { z } from 'zod';

/** E.164 phone, e.g. +919876543210. Indian 10-digit numbers are normalised by `normalisePhone`. */
export const PHONE_REGEX = /^\+[1-9][0-9]{7,14}$/;
export const phoneSchema = z
  .string()
  .regex(PHONE_REGEX, 'Use international format, e.g. +919876543210');

/** Accepts "98765 43210", "09876543210", "+91 98765-43210" and returns E.164 for India; passes E.164 through. */
export function normalisePhone(input: string, defaultCountryCode = '+91'): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (trimmed.startsWith('+')) return `+${digits}`;
  if (digits.length === 10) return `${defaultCountryCode}${digits}`;
  if (digits.length === 11 && digits.startsWith('0'))
    return `${defaultCountryCode}${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

export const phoneInputSchema = z
  .string()
  .min(8)
  .transform((v) => normalisePhone(v))
  .pipe(phoneSchema);

export const idSchema = z.uuid();
export const emailSchema = z.email().transform((v) => v.toLowerCase());

/** Cursor pagination: `?cursor=&limit=` → `{ data, nextCursor }`. */
export const paginationQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const paged = <T extends z.ZodType>(item: T) =>
  z.object({ data: z.array(item), nextCursor: z.string().nullable() });

/** YYYY-MM-DD that is a real calendar day (2030-02-30 is refused here, not later by the database). */
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, 'That is not a real date.');
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
export const isoDateTimeSchema = z.iso.datetime({ offset: true });

export const paiseSchema = z.number().int().min(0);

export const errorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});
