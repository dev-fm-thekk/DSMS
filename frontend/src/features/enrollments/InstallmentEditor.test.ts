import { describe, expect, it } from 'vitest';
import { emptyRow, evenRows, toInstallments, totalOf } from './InstallmentEditor';

describe('instalment helpers', () => {
  it('splits an amount evenly and puts odd paise on the first payment, so the total is exact', () => {
    const rows = evenRows(100001, 3); // ₹1000.01
    expect(rows.map((r) => r.amount)).toEqual(['333.35', '333.33', '333.33']);
    expect(totalOf(rows)).toBe(100001);
  });

  it('adds up what was typed, ignoring blanks', () => {
    const rows = [
      { ...emptyRow(1), amount: '3,000' },
      { ...emptyRow(2), amount: '' },
      { ...emptyRow(3), amount: '1999.99' },
    ];
    expect(totalOf(rows)).toBe(499999);
  });

  it('is not ready while an amount, a name or a set date is missing', () => {
    const ok = { label: 'Deposit', amount: '1000', trigger: 'on_enrollment', dueDate: '' };
    expect(toInstallments([ok])).toEqual([
      { label: 'Deposit', amountPaise: 100000, trigger: 'on_enrollment', dueDate: null },
    ]);
    expect(toInstallments([{ ...ok, amount: '' }])).toBeNull();
    expect(toInstallments([{ ...ok, label: ' ' }])).toBeNull();
    expect(toInstallments([{ ...ok, trigger: 'fixed_date' }])).toBeNull();
    expect(
      toInstallments([{ ...ok, trigger: 'fixed_date', dueDate: '2027-01-15' }])?.[0]?.dueDate,
    ).toBe('2027-01-15');
  });

  it('sets a date only for "on a set date" payments', () => {
    const r = toInstallments([
      { label: 'A', amount: '10', trigger: 'before_dl_test', dueDate: '2027-02-02' },
    ]);
    expect(r?.[0]?.dueDate).toBeNull();
  });
});
