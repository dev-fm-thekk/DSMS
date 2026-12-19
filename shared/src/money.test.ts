import { describe, expect, it } from 'vitest';
import {
  addExclusive,
  formatINR,
  priceLine,
  splitInclusive,
  splitInstallments,
  summariseInvoice,
} from './money';

describe('formatINR (Indian digit grouping)', () => {
  it('groups in lakhs and crores', () => {
    expect(formatINR(350_000)).toBe('₹3,500');
    expect(formatINR(12_345_600)).toBe('₹1,23,456');
    expect(formatINR(1_050_000)).toBe('₹10,500');
    expect(formatINR(123_456_789_00)).toBe('₹12,34,56,789');
    expect(formatINR(45_050)).toBe('₹450.50');
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(-70_000)).toBe('-₹700');
  });
  it('rejects fractional paise', () => {
    expect(() => formatINR(10.5)).toThrow();
  });
});

describe('GST maths (integer paise, 18%)', () => {
  it('splits a GST-inclusive ₹3,500 course into taxable value and CGST/SGST', () => {
    const g = splitInclusive(350_000, 1800, true);
    expect(g.taxableValue).toBe(296_610); // ₹2,966.10
    expect(g.cgst + g.sgst).toBe(53_390); // ₹533.90
    expect(g.cgst).toBe(26_695);
    expect(g.sgst).toBe(26_695);
    expect(g.total).toBe(350_000);
  });
  it('puts the odd paisa on SGST and never loses a paisa', () => {
    for (const gross of [1, 99, 12_345, 750_000, 1_050_001, 70_000]) {
      const g = splitInclusive(gross, 1800, true);
      expect(g.taxableValue + g.cgst + g.sgst).toBe(gross);
      expect(g.sgst - g.cgst).toBeGreaterThanOrEqual(0);
      expect(g.sgst - g.cgst).toBeLessThanOrEqual(1);
    }
  });
  it('uses IGST for inter-state supplies', () => {
    const g = splitInclusive(118_000, 1800, false);
    expect(g).toMatchObject({
      taxableValue: 100_000,
      cgst: 0,
      sgst: 0,
      igst: 18_000,
      total: 118_000,
    });
  });
  it('adds GST on top of a GST-exclusive price', () => {
    expect(addExclusive(100_000, 1800, true)).toMatchObject({
      taxableValue: 100_000,
      cgst: 9_000,
      sgst: 9_000,
      total: 118_000,
    });
  });
});

describe('invoice with a government fee shown apart', () => {
  it('school fee carries GST, RTO fee does not, total rounds to the rupee', () => {
    const ctx = { pricesIncludeGst: true, intraState: true };
    const course = priceLine(
      { unitPricePaise: 1_050_000, quantity: 1, taxTreatment: 'taxable', gstRateBps: 1800 },
      ctx,
    );
    const rto = priceLine(
      { unitPricePaise: 25_050, quantity: 1, taxTreatment: 'pure_agent', gstRateBps: 0 },
      ctx,
    );
    expect(rto).toMatchObject({ taxableValue: 0, cgst: 0, sgst: 0, nonTaxable: 25_050 });
    const t = summariseInvoice([course, rto]);
    expect(t.taxableValue + t.cgst + t.sgst + t.igst + t.nonTaxable + t.roundOff).toBe(t.total);
    expect(t.nonTaxable).toBe(25_050);
    expect(t.total % 100).toBe(0);
    expect(Math.abs(t.roundOff)).toBeLessThanOrEqual(50);
  });
  it('a line discount reduces the taxable value', () => {
    const l = priceLine(
      {
        unitPricePaise: 118_000,
        quantity: 1,
        discountPaise: 18_000,
        taxTreatment: 'taxable',
        gstRateBps: 1800,
      },
      { pricesIncludeGst: true, intraState: true },
    );
    expect(l.total).toBe(100_000);
    expect(l.taxableValue).toBe(84_746);
  });
});

describe('installments', () => {
  it('splits 50/50 and the last one absorbs rounding', () => {
    expect(splitInstallments(1_050_001, [5000, 5000])).toEqual([525_000, 525_001]);
    expect(splitInstallments(750_000, [5000, 5000])).toEqual([375_000, 375_000]);
  });
  it('requires 100%', () => {
    expect(() => splitInstallments(100, [5000, 4000])).toThrow();
  });
});
