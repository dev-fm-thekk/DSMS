import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  businessDate,
  candidateSlots,
  dayRange,
  diffDays,
  financialYear,
  isLateCancellation,
  wallClock,
  zonedToUtc,
} from './time';

describe('tenant timezone', () => {
  it('Kolkata is UTC+5:30', () => {
    const t = zonedToUtc('2026-12-21', '06:00', 'Asia/Kolkata');
    expect(t.toISOString()).toBe('2026-12-21T00:30:00.000Z');
    expect(wallClock(t, 'Asia/Kolkata')).toBe('06:00');
  });
  it('the business date near midnight depends on the zone', () => {
    const instant = new Date('2026-12-21T19:00:00Z'); // 00:30 next day in Kolkata
    expect(businessDate(instant, 'Asia/Kolkata')).toBe('2026-12-22');
    expect(businessDate(instant, 'UTC')).toBe('2026-12-21');
    expect(businessDate(instant, 'America/New_York')).toBe('2026-12-21');
  });
  it('handles daylight saving for schools outside India', () => {
    expect(zonedToUtc('2026-07-01', '09:00', 'America/New_York').toISOString()).toBe(
      '2026-07-01T13:00:00.000Z',
    );
    expect(zonedToUtc('2026-01-01', '09:00', 'America/New_York').toISOString()).toBe(
      '2026-01-01T14:00:00.000Z',
    );
  });
  it('a day is [midnight, next midnight)', () => {
    const { start, end } = dayRange('2026-12-21', 'Asia/Kolkata');
    expect(end.getTime() - start.getTime()).toBe(86_400_000);
  });
});

describe('calendar arithmetic', () => {
  it('adds days and months with clamping', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
    expect(diffDays('2026-12-01', '2026-12-31')).toBe(30);
  });
  it('licence rule: 30 days after issue, expires after 6 months', () => {
    const issued = '2026-12-19';
    expect(addDays(issued, 30)).toBe('2027-01-18');
    expect(addMonths(issued, 6)).toBe('2027-06-19');
  });
  it('Indian financial year runs April to March', () => {
    expect(financialYear('2026-04-01')).toBe('2026-27');
    expect(financialYear('2027-03-31')).toBe('2026-27');
    expect(financialYear('2027-04-01')).toBe('2027-28');
    expect(financialYear('2099-12-01')).toBe('2099-00');
  });
});

describe('lesson slots', () => {
  it('45-minute car lessons between 06:00 and 20:00 in 15-minute steps', () => {
    const slots = candidateSlots({
      date: '2026-12-21',
      openTime: '06:00',
      closeTime: '20:00',
      durationMinutes: 45,
      stepMinutes: 15,
    });
    expect(slots).toHaveLength(54); // starts 06:00 … 19:15 (last lesson ends exactly 20:00)
    expect(wallClock(slots[0]!.start)).toBe('06:00');
    expect(wallClock(slots.at(-1)!.end)).toBe('20:00');
  });
  it('30-minute scooter lessons end by closing time', () => {
    const slots = candidateSlots({
      date: '2026-12-21',
      openTime: '06:00',
      closeTime: '20:00',
      durationMinutes: 30,
      stepMinutes: 30,
    });
    expect(slots).toHaveLength(28);
  });
});

describe('late cancellation (cutoff 3 hours)', () => {
  const start = new Date('2026-12-21T01:30:00Z');
  it('counts when cancelled less than 3 hours before', () => {
    expect(isLateCancellation(start, new Date('2026-12-20T23:00:00Z'))).toBe(true); // 2.5 h
    expect(isLateCancellation(start, new Date('2026-12-21T01:00:00Z'))).toBe(true);
  });
  it('is free at 3 hours or more', () => {
    expect(isLateCancellation(start, new Date('2026-12-20T22:30:00Z'))).toBe(false); // exactly 3 h
    expect(isLateCancellation(start, new Date('2026-12-20T10:00:00Z'))).toBe(false);
  });
  it('respects a school-specific cutoff', () => {
    expect(isLateCancellation(start, new Date('2026-12-20T22:30:00Z'), 4)).toBe(true);
  });
});
