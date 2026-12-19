import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatTime,
  humanize,
  methodLabel,
  money,
  toPaise,
} from './format';

describe('toPaise', () => {
  it('turns rupees typed in a box into paise', () => {
    expect(toPaise('1250.50')).toBe(125050);
    expect(toPaise('1,250')).toBe(125000);
    expect(toPaise(' 0 ')).toBe(0);
  });
  it('refuses blanks, words and negatives', () => {
    expect(toPaise('')).toBeNull();
    expect(toPaise('abc')).toBeNull();
    expect(toPaise('-5')).toBeNull();
  });
  it('does not lose a paisa to floating point', () => {
    expect(toPaise('19.99')).toBe(1999);
    expect(toPaise('0.07')).toBe(7);
  });
});

describe('labels', () => {
  it('writes snake_case as words, with licence abbreviations in capitals', () => {
    expect(humanize('trial_scheduled')).toBe('Trial scheduled');
    expect(humanize('ll_applied')).toBe('LL applied');
    expect(humanize('dl_test_booked')).toBe('DL test booked');
    expect(humanize('whatsapp')).toBe('WhatsApp');
  });
  it('names payment methods the way people say them', () => {
    expect(methodLabel('upi')).toBe('UPI');
    expect(methodLabel('bank_transfer')).toBe('Bank transfer');
  });
  it('shows rupees', () => {
    expect(money(750000)).toContain('7,500');
  });
});

describe('dates', () => {
  it('reads the way Postgres writes a timestamp (a space instead of a T)', () => {
    expect(formatDate('2026-12-23 06:00:00+05:30')).toBe('23 Dec 2026');
    expect(formatTime('2026-12-23 06:00:00+05:30')).toBe('6:00 am');
    expect(formatDateTime('2026-12-23T00:30:00.000Z')).toBe('23 Dec 2026, 6:00 am');
  });
  it('shows nothing, and does not throw, for a missing or broken date', () => {
    expect(formatDate('')).toBe('');
    expect(formatDate('not a date')).toBe('');
    expect(formatTime(undefined as unknown as string)).toBe('');
    expect(formatDateTime('2026-13-45')).toBe('');
  });
});
