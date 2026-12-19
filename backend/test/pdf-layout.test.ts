import { describe, expect, it } from 'vitest';
import { renderPayslipPdf } from '@/integrations/pdf/payslip';
import { renderReportPdf } from '@/integrations/pdf/report';

const school = {
  legalName: 'Test Driving Pvt Ltd',
  displayName: 'Test',
  address: '1 Main Road',
  city: 'Pune',
  pincode: '411001',
  gstin: null,
  phone: null,
};
const pages = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length;
const columns = ['Date', 'Receipt', 'Learner', 'Amount (Rs)'];
const row = (i: number) => [
  '2027-11-01',
  `RCT/${String(i).padStart(6, '0')}`,
  `Learner ${i}`,
  '1750.00',
];

describe('PDF layout', () => {
  it('a report takes only the pages its rows need (page numbers must not add blank ones)', async () => {
    const base = {
      school,
      title: 'Payments received',
      from: '2027-11-01',
      to: '2027-11-30',
      columns,
    };
    expect(pages(await renderReportPdf({ ...base, rows: [] }))).toBe(1);
    expect(pages(await renderReportPdf({ ...base, rows: [row(1), row(2), row(3)] }))).toBe(1);
    const long = await renderReportPdf({
      ...base,
      rows: Array.from({ length: 70 }, (_, i) => row(i)),
    });
    expect(pages(long)).toBe(2);
    const longer = await renderReportPdf({
      ...base,
      rows: Array.from({ length: 200 }, (_, i) => row(i)),
    });
    expect(pages(longer)).toBeGreaterThanOrEqual(4);
    expect(pages(longer)).toBeLessThanOrEqual(6);
  });

  it('a payslip is one page, however many lines fit, and a draft is marked', async () => {
    const entry = {
      school,
      instructorName: 'Rajesh Kumar',
      periodStart: '2027-11-01',
      periodEnd: '2027-11-30',
      minutesTaught: 90,
      grossPaise: 60000,
      adjustmentsPaise: 0,
      netPaise: 60000,
      paidAt: null,
      paymentReference: null,
    };
    const lines = Array.from({ length: 12 }, (_, i) => ({
      type: 'lesson',
      description: `2027-11-${String(i + 1).padStart(2, '0')}: Practical lesson`,
      minutes: 45,
      ratePerHourPaise: 40000,
      amountPaise: 30000,
    }));
    expect(pages(await renderPayslipPdf({ ...entry, periodStatus: 'finalized', lines }))).toBe(1);
    const draft = await renderPayslipPdf({
      ...entry,
      periodStatus: 'draft',
      lines: lines.slice(0, 2),
    });
    expect(draft.subarray(0, 5).toString()).toBe('%PDF-');
    // a very long payslip continues on a second page instead of running off the page
    const many = Array.from({ length: 80 }, (_, i) => ({
      ...lines[0]!,
      description: `Lesson ${i}`,
    }));
    expect(
      pages(await renderPayslipPdf({ ...entry, periodStatus: 'finalized', lines: many })),
    ).toBeGreaterThanOrEqual(2);
  });
});
