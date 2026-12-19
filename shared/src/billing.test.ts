import { describe, expect, it } from 'vitest';
import {
  amountInWords,
  createCreditNoteSchema,
  createInvoiceSchema,
  dateSchema,
  proportionalSplit,
  recordPaymentSchema,
  updateInvoiceSchema,
} from './index';

const UUID = '3f2b8c1e-5d4a-4e7b-9a10-2c6d8e9f0a1b';
const OTHER = '9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d';

describe('splitting an amount in proportion', () => {
  it('always adds up exactly, however the paise fall', () => {
    for (const [total, parts] of [
      [175_000, [296_610, 26_695, 26_695, 0, 0]],
      [1, [1, 1, 1]],
      [100, [1, 1, 1]],
      [99_999, [7, 11, 13, 17, 19]],
      [5, [0, 3, 0, 3, 0]],
    ] as [number, number[]][]) {
      const out = proportionalSplit(total, parts);
      expect(out.reduce((a, b) => a + b, 0)).toBe(total);
      expect(out.every((n, i) => n >= 0 && (parts[i] !== 0 || n === 0))).toBe(true); // nothing lands on an empty part
    }
  });

  it('keeps the proportions', () => {
    expect(proportionalSplit(1000, [1, 3])).toEqual([250, 750]);
    expect(proportionalSplit(10, [1, 1, 1])).toEqual([4, 3, 3]); // the extra paisa goes to the first of equals
  });

  it('refuses to split across nothing', () => {
    expect(() => proportionalSplit(10, [0, 0])).toThrow(RangeError);
  });
});

describe('amount in words', () => {
  it.each([
    [0, 'Rupees zero only'],
    [100, 'Rupees one only'],
    [1_150_00, 'Rupees one thousand one hundred fifty only'],
    [10_500_00, 'Rupees ten thousand five hundred only'],
    [350_000, 'Rupees three thousand five hundred only'],
    [1_23_456_00, 'Rupees one lakh twenty-three thousand four hundred fifty-six only'],
    [2_50_00_000_00, 'Rupees two crore fifty lakh only'],
    [12_345, 'Rupees one hundred twenty-three and forty-five paise only'],
    [50, 'Paise fifty only'],
  ])('%i paise reads as "%s"', (paise, words) => {
    expect(amountInWords(paise)).toBe(words);
  });
});

describe('real calendar dates', () => {
  it('refuses days that do not exist', () => {
    expect(dateSchema.safeParse('2030-02-28').success).toBe(true);
    expect(dateSchema.safeParse('2028-02-29').success).toBe(true); // a leap year
    expect(dateSchema.safeParse('2030-02-29').success).toBe(false);
    expect(dateSchema.safeParse('2030-13-01').success).toBe(false);
    expect(dateSchema.safeParse('2030-04-31').success).toBe(false);
    expect(dateSchema.safeParse('30-04-2030').success).toBe(false);
  });
});

describe('invoice lines', () => {
  const line = { lineType: 'extra_lesson', description: 'Extra lesson', unitPricePaise: 45_000 };

  it('accepts a normal line with defaults', () => {
    const r = createInvoiceSchema.parse({ learnerId: UUID, lines: [line] });
    expect(r.lines[0]).toMatchObject({ quantity: 1, discountPaise: 0, enrollmentId: null });
    expect(r.issue).toBe(false);
  });

  it('government fees are pure agent: no GST, and a taxable one is refused', () => {
    const fee = { lineType: 'government_fee', description: 'RTO test fee', unitPricePaise: 50_000 };
    expect(createInvoiceSchema.safeParse({ learnerId: UUID, lines: [fee] }).success).toBe(true);
    expect(
      createInvoiceSchema.safeParse({
        learnerId: UUID,
        lines: [{ ...fee, taxTreatment: 'taxable' }],
      }).success,
    ).toBe(false);
  });

  it('only taxable lines carry a GST rate, and only a real slab is allowed', () => {
    const bad = (over: object) =>
      createInvoiceSchema.safeParse({ learnerId: UUID, lines: [{ ...line, ...over }] }).success;
    expect(bad({ gstRateBps: 1800 })).toBe(true);
    expect(bad({ gstRateBps: 1700 })).toBe(false);
    expect(bad({ taxTreatment: 'exempt', gstRateBps: 1800 })).toBe(false);
    expect(bad({ taxTreatment: 'exempt' })).toBe(true);
    expect(bad({ quantity: 0 })).toBe(false);
    expect(bad({ unitPricePaise: -1 })).toBe(false);
    expect(bad({ description: 'x' })).toBe(false);
  });

  it('needs at least one line, a real GST state, and a valid GSTIN when one is given', () => {
    expect(createInvoiceSchema.safeParse({ learnerId: UUID, lines: [] }).success).toBe(false);
    expect(
      createInvoiceSchema.safeParse({ learnerId: UUID, lines: [line], placeOfSupplyState: '99' })
        .success,
    ).toBe(false);
    expect(
      createInvoiceSchema.safeParse({ learnerId: UUID, lines: [line], placeOfSupplyState: '29' })
        .success,
    ).toBe(true);
    const billTo = (gstin: string) =>
      createInvoiceSchema.safeParse({
        learnerId: UUID,
        lines: [line],
        billTo: { name: 'Acme Pvt Ltd', gstin },
      }).success;
    expect(billTo('27AAPFU0939F1ZV')).toBe(true);
    expect(billTo('not-a-gstin')).toBe(false);
  });

  it('an update changes only what is sent', () => {
    expect(updateInvoiceSchema.safeParse({}).success).toBe(false);
    expect(updateInvoiceSchema.parse({ notes: 'Hello' })).toEqual({ notes: 'Hello' });
  });
});

describe('recording a payment', () => {
  const base = { learnerId: UUID, amountPaise: 175_000, method: 'cash' };

  it('cash needs no reference, UPI and cheques do', () => {
    expect(recordPaymentSchema.safeParse(base).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ ...base, method: 'upi' }).success).toBe(false);
    expect(
      recordPaymentSchema.safeParse({ ...base, method: 'upi', reference: '4123456789' }).success,
    ).toBe(true);
    expect(recordPaymentSchema.safeParse({ ...base, method: 'cheque' }).success).toBe(false);
  });

  it('must be more than zero', () => {
    expect(recordPaymentSchema.safeParse({ ...base, amountPaise: 0 }).success).toBe(false);
    expect(recordPaymentSchema.safeParse({ ...base, amountPaise: 10.5 }).success).toBe(false);
  });

  it('named allocations must add up to the payment, once per invoice', () => {
    const alloc = (a: { invoiceId: string; amountPaise: number }[]) =>
      recordPaymentSchema.safeParse({ ...base, allocations: a }).success;
    expect(alloc([{ invoiceId: UUID, amountPaise: 175_000 }])).toBe(true);
    expect(
      alloc([
        { invoiceId: UUID, amountPaise: 100_000 },
        { invoiceId: OTHER, amountPaise: 75_000 },
      ]),
    ).toBe(true);
    expect(alloc([{ invoiceId: UUID, amountPaise: 100_000 }])).toBe(false); // does not add up
    expect(
      alloc([
        { invoiceId: UUID, amountPaise: 100_000 },
        { invoiceId: UUID, amountPaise: 75_000 },
      ]),
    ).toBe(false); // same invoice twice
  });
});

describe('credit notes', () => {
  it('need a reason and an amount above zero', () => {
    expect(
      createCreditNoteSchema.safeParse({ reason: 'Cancelled', amountPaise: 100 }).success,
    ).toBe(true);
    expect(createCreditNoteSchema.safeParse({ reason: 'Cancelled', amountPaise: 0 }).success).toBe(
      false,
    );
    expect(createCreditNoteSchema.safeParse({ reason: 'No', amountPaise: 100 }).success).toBe(
      false,
    );
  });
});
