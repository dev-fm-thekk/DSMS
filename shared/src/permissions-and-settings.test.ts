import { describe, expect, it } from 'vitest';
import { can, permissionScope, PERMISSION_MATRIX, type Permission } from './auth/permissions';
import { defaultSettingRows, parseSetting, SETTINGS } from './settings-registry';
import { ENUMS } from './enums';
import { isTenantUsable, slugSchema } from './tenancy';
import { normalisePhone, phoneInputSchema } from './schemas/common';

describe('permissions', () => {
  it('learners see only their own lessons; guardians their linked learners; staff everything', () => {
    expect(permissionScope(['learner'], 'lesson:read')).toBe('own');
    expect(permissionScope(['guardian'], 'lesson:read')).toBe('linked');
    expect(permissionScope(['office_staff'], 'lesson:read')).toBe('any');
    expect(permissionScope(['instructor'], 'lesson:read')).toBe('own');
  });
  it('the widest scope wins when a person holds several roles (owner who also teaches)', () => {
    expect(permissionScope(['instructor', 'owner'], 'lesson:read')).toBe('any');
  });
  it('instructors can write reports for their own lessons but cannot touch money', () => {
    expect(permissionScope(['instructor'], 'lesson_report:write')).toBe('own');
    expect(can(['instructor'], 'invoice:read')).toBe(false);
    expect(can(['instructor'], 'payment:record')).toBe(false);
  });
  it('only owner and manager run payroll, reports and settings', () => {
    for (const p of ['payroll:manage', 'report:view', 'settings:manage'] as Permission[]) {
      expect(can(['owner'], p)).toBe(true);
      expect(can(['manager'], p)).toBe(true);
      expect(can(['office_staff'], p)).toBe(false);
      expect(can(['learner'], p)).toBe(false);
    }
  });
  it('every permission is granted to at least one role', () => {
    for (const [name, row] of Object.entries(PERMISSION_MATRIX)) {
      expect(Object.keys(row).length, name).toBeGreaterThan(0);
    }
  });
});

describe('settings registry', () => {
  it('every default satisfies its own schema', () => {
    for (const key of Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]) {
      expect(() => parseSetting(key, SETTINGS[key].default), key).not.toThrow();
    }
  });
  it('rejects bad values', () => {
    expect(() => parseSetting('billing.gst_rate_bps', 1700)).toThrow();
    expect(() =>
      parseSetting('booking.operating_hours', { start: '20:00', end: '06:00' }),
    ).toThrow();
    expect(() => parseSetting('reminders.lesson_reminder_time', '6pm')).toThrow();
  });
  it('keys match the database constraint', () => {
    for (const r of defaultSettingRows()) expect(r.key).toMatch(/^[a-z_]+(\.[a-z_]+)+$/);
  });
});

describe('enums', () => {
  it('have no duplicates and use snake_case values', () => {
    for (const [name, values] of Object.entries(ENUMS)) {
      expect(new Set(values).size, name).toBe(values.length);
      for (const v of values) expect(v, `${name}.${v}`).toMatch(/^[a-z0-9_]+$/);
    }
  });
});

describe('tenancy', () => {
  it('slugs: valid, reserved and malformed', () => {
    expect(slugSchema.parse('FirstGear')).toBe('firstgear');
    expect(slugSchema.parse('pune-drive-school')).toBe('pune-drive-school');
    for (const bad of [
      'ab',
      '-bad',
      'bad-',
      'has space',
      'api',
      'platform',
      'x'.repeat(31),
      'under_score',
    ]) {
      expect(slugSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
  it('suspended and cancelled schools are not usable', () => {
    expect(isTenantUsable('trialing')).toBe(true);
    expect(isTenantUsable('past_due')).toBe(true);
    expect(isTenantUsable('suspended')).toBe(false);
    expect(isTenantUsable('cancelled')).toBe(false);
  });
});

describe('phone numbers', () => {
  it('normalises the ways Indians write them', () => {
    for (const input of [
      '98765 43210',
      '09876543210',
      '+91 98765-43210',
      '919876543210',
      '9876543210',
    ]) {
      expect(normalisePhone(input), input).toBe('+919876543210');
    }
  });
  it('rejects junk', () => {
    expect(phoneInputSchema.safeParse('12345').success).toBe(false);
  });
});
