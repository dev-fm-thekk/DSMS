import { describe, expect, it } from 'vitest';
import { bucketFor, dueAmounts } from '@/modules/billing/dues.service';

type Sched = Parameters<typeof dueAmounts>[1];
const inv = (over: Partial<Parameters<typeof dueAmounts>[0]> = {}) => ({
  balancePaise: 350_000,
  amountPaidPaise: 0,
  creditedPaise: 0,
  issueDate: '2030-01-01',
  dueDate: '2030-01-01',
  ...over,
});
const sched = (a: [string, string | null, number, string][]): Sched =>
  a.map(([trigger, dueDate, amountPaise, status], i) => ({
    sequenceNo: i + 1,
    trigger,
    dueDate,
    amountPaise,
    status,
  }));

describe('ageing buckets', () => {
  it('matches the database view: not yet late, then 30, 60 and beyond', () => {
    expect(bucketFor(0)).toBe('not_due');
    expect(bucketFor(-3)).toBe('not_due');
    expect(bucketFor(1)).toBe('0_30');
    expect(bucketFor(30)).toBe('0_30');
    expect(bucketFor(31)).toBe('31_60');
    expect(bucketFor(60)).toBe('31_60');
    expect(bucketFor(61)).toBe('60_plus');
  });
});

describe('what is due now', () => {
  it('half on joining, the rest before the test: only the first half is due at first', () => {
    const s = sched([
      ['on_enrollment', null, 175_000, 'due'],
      ['before_dl_test', null, 175_000, 'upcoming'],
    ]);
    expect(dueAmounts(inv(), s, '2030-01-01')).toEqual({
      dueNowPaise: 175_000,
      notYetDuePaise: 175_000,
      dueDate: '2030-01-01',
      daysOverdue: 0,
    });
  });

  it('money covers the instalments in order', () => {
    const s = sched([
      ['on_enrollment', null, 175_000, 'paid'],
      ['before_dl_test', null, 175_000, 'upcoming'],
    ]);
    const r = dueAmounts(inv({ amountPaidPaise: 175_000, balancePaise: 175_000 }), s, '2030-03-01');
    expect(r).toMatchObject({ dueNowPaise: 0, notYetDuePaise: 175_000, daysOverdue: 0 });
  });

  it('once the test is booked the balance falls due', () => {
    const s = sched([
      ['on_enrollment', null, 175_000, 'paid'],
      ['before_dl_test', null, 175_000, 'due'],
    ]);
    const r = dueAmounts(inv({ amountPaidPaise: 175_000, balancePaise: 175_000 }), s, '2030-01-11');
    expect(r.dueNowPaise).toBe(175_000);
    expect(r.notYetDuePaise).toBe(0);
    expect(r.daysOverdue).toBe(10); // since the invoice date: no other date is known
  });

  it('a part payment leaves the rest of the first instalment due', () => {
    const s = sched([
      ['on_enrollment', null, 175_000, 'due'],
      ['before_dl_test', null, 175_000, 'upcoming'],
    ]);
    const r = dueAmounts(inv({ amountPaidPaise: 100_000, balancePaise: 250_000 }), s, '2030-01-01');
    expect(r).toMatchObject({ dueNowPaise: 75_000, notYetDuePaise: 175_000 });
  });

  it('a debt is as old as its oldest unpaid part', () => {
    const s = sched([
      ['on_enrollment', null, 100_000, 'due'],
      ['fixed_date', '2029-10-01', 250_000, 'overdue'],
    ]);
    const r = dueAmounts(inv({ issueDate: '2029-12-30' }), s, '2030-01-01');
    expect(r.dueNowPaise).toBe(350_000);
    expect(r.dueDate).toBe('2029-10-01');
    expect(r.daysOverdue).toBe(92);
    expect(bucketFor(r.daysOverdue)).toBe('60_plus');
  });

  it('credit counts like payment', () => {
    const s = sched([
      ['on_enrollment', null, 175_000, 'paid'],
      ['before_dl_test', null, 175_000, 'due'],
    ]);
    const r = dueAmounts(
      inv({ amountPaidPaise: 175_000, creditedPaise: 175_000, balancePaise: 0 }),
      s,
      '2030-02-01',
    );
    expect(r.dueNowPaise).toBe(0);
  });

  it('an invoice with no schedule is due in full on its due date', () => {
    expect(dueAmounts(inv({ dueDate: '2030-01-10' }), undefined, '2030-01-05')).toMatchObject({
      dueNowPaise: 0,
      notYetDuePaise: 350_000,
      daysOverdue: 0,
    });
    expect(dueAmounts(inv({ dueDate: '2030-01-10' }), undefined, '2030-01-25')).toMatchObject({
      dueNowPaise: 350_000,
      notYetDuePaise: 0,
      daysOverdue: 15,
    });
    expect(dueAmounts(inv(), [], '2030-01-01').dueNowPaise).toBe(350_000);
  });
});
