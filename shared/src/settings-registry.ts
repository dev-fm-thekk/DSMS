import { z } from 'zod';

/**
 * Registry of every per-school setting: key → Zod type + default (PLAN.md §6.4.1).
 * Defaults are copied into a school's `settings` rows when it is provisioned. A missing row falls back to
 * the default here. Writes are validated against the schema, so a bad value can never be stored.
 */
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24 hour)');
const nonNegInt = z.number().int().min(0);
const posInt = z.number().int().min(1);

export const SETTINGS = {
  'booking.operating_hours': {
    schema: z
      .object({ start: hhmm, end: hhmm })
      .refine((v) => v.end > v.start, 'End must be after start'),
    default: { start: '06:00', end: '20:00' },
    description: 'Lessons may only be booked between these local times.',
  },
  'booking.slot_step_minutes': {
    schema: z.number().int().min(5).max(60),
    default: 15,
    description: 'Granularity of bookable start times.',
  },
  'booking.cancellation_cutoff_hours': {
    schema: nonNegInt.max(72),
    default: 3,
    description:
      'A learner cancellation closer than this to the lesson start still counts as used.',
  },
  'booking.min_notice_minutes': {
    schema: nonNegInt,
    default: 60,
    description: 'Self-service bookings need at least this much notice.',
  },
  'booking.max_advance_days': {
    schema: posInt.max(180),
    default: 21,
    description: 'How far ahead learners can book.',
  },
  'booking.pickup_buffer_minutes': {
    schema: nonNegInt.max(60),
    default: 15,
    description: 'Extra time reserved before a lesson with home pick-up.',
  },
  'billing.gst_rate_bps': {
    schema: z
      .number()
      .int()
      .refine((v) => [0, 500, 1200, 1800, 2800].includes(v), 'Not a GST slab'),
    default: 1800,
    description: 'GST rate in basis points (1800 = 18%).',
  },
  'billing.sac_code': {
    schema: z.string().regex(/^\d{4,8}$/),
    default: '999293',
    description: 'Services Accounting Code printed on invoices. Confirm with your accountant.',
  },
  'billing.prices_include_gst': {
    schema: z.boolean(),
    default: true,
    description: 'Course prices already include GST.',
  },
  'billing.trial_lesson_price_paise': {
    schema: nonNegInt,
    default: 0,
    description: 'Price of a trial lesson (0 = free).',
  },
  'licence.ll_to_dl_min_days': {
    schema: nonNegInt,
    default: 30,
    description: 'Days that must pass between learner licence issue and the driving test.',
  },
  'licence.ll_validity_months': {
    schema: posInt.max(24),
    default: 6,
    description: 'Learner licence validity.',
  },
  'licence.dl_retest_min_days': {
    schema: nonNegInt,
    default: 7,
    description: 'Minimum gap before re-taking a failed driving test.',
  },
  'assessments.mock_test': {
    schema: z.object({ questions: posInt, pass_mark: posInt, minutes: posInt }),
    default: { questions: 15, pass_mark: 9, minutes: 10 },
    description: 'Mock learner licence test format.',
  },
  'assessments.ll_ready_rule': {
    schema: z.object({ last_n: posInt, min_pct: z.number().int().min(1).max(100) }),
    default: { last_n: 3, min_pct: 80 },
    description:
      'A learner is ready for the LL test when the last N mock tests average at least this %.',
  },
  'reminders.vehicle_doc_days': {
    schema: z.array(posInt).min(1),
    default: [30, 15, 7, 1],
    description: 'Days before a vehicle document expires to send reminders.',
  },
  'reminders.licence_expiry_days': {
    schema: z.array(posInt).min(1),
    default: [30, 15, 7],
    description: 'Days before a learner licence expires to send reminders.',
  },
  'reminders.lesson_reminder_time': {
    schema: hhmm,
    default: '18:00',
    description: 'Local time the day-before lesson reminder is sent.',
  },
  'routing.vehicle_breakdown_user_ids': {
    schema: z.array(z.uuid()),
    default: [] as string[],
    description: 'People alerted immediately when a vehicle breaks down.',
  },
  'payroll.test_day_duty_paise': {
    schema: nonNegInt,
    default: 30000,
    description: 'Flat pay for an instructor on an RTO test day.',
  },
} as const;

export type SettingKey = keyof typeof SETTINGS;
export type SettingValue<K extends SettingKey> = z.infer<(typeof SETTINGS)[K]['schema']>;

export const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return key in SETTINGS;
}

/** Validate a value for a key. Throws ZodError on bad input. */
export function parseSetting<K extends SettingKey>(key: K, value: unknown): SettingValue<K> {
  return SETTINGS[key].schema.parse(value) as SettingValue<K>;
}

/** All defaults as rows, used when provisioning a school. */
export function defaultSettingRows(): { key: SettingKey; value: unknown; description: string }[] {
  return SETTING_KEYS.map((key) => ({
    key,
    value: SETTINGS[key].default,
    description: SETTINGS[key].description,
  }));
}
