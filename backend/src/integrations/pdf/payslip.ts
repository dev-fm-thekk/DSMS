import PDFDocument from 'pdfkit';
import { amountInWords } from '@dsms/shared';
import { inr, longDate } from './format';
import type { PdfSchool } from './invoice';

export interface PayslipInput {
  school: PdfSchool;
  instructorName: string;
  /** school-local dates, YYYY-MM-DD */
  periodStart: string;
  periodEnd: string;
  /** a draft is marked as not final */
  periodStatus: 'draft' | 'finalized' | 'paid';
  minutesTaught: number;
  grossPaise: number;
  adjustmentsPaise: number;
  netPaise: number;
  paidAt: string | null;
  paymentReference: string | null;
  lines: {
    type: string;
    description: string;
    minutes: number | null;
    ratePerHourPaise: number | null;
    amountPaise: number;
  }[];
}

const MARGIN = 40;
const GREY = '#555555';

/** An instructor's payslip for one pay period, made on demand from the stored pay. */
export function renderPayslipPdf(p: PayslipInput): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    info: { Title: `Payslip ${p.periodStart} to ${p.periodEnd}` },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const w = doc.page.width - MARGIN * 2;

  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#000000')
    .text(p.school.legalName, MARGIN, MARGIN, { width: w });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GREY)
    .text([p.school.address, p.school.city, p.school.pincode].filter(Boolean).join(', '), {
      width: w,
    });
  doc.moveDown(0.8).font('Helvetica-Bold').fontSize(14).fillColor('#000000').text('PAYSLIP');
  if (p.periodStatus === 'draft')
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#b00020')
      .text('Draft: the period has not been finalised, so these figures can still change.');
  doc.moveDown(0.5);

  const pair = (k: string, v: string) => {
    const y = doc.y;
    doc.font('Helvetica').fontSize(9).fillColor(GREY).text(k, MARGIN, y, { width: 110 });
    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#000000')
      .text(v, MARGIN + 110, y, { width: w - 110 });
    doc.y = Math.max(doc.y, y + 15);
  };
  pair('Instructor', p.instructorName);
  pair('Pay period', `${longDate(p.periodStart)} to ${longDate(p.periodEnd)}`);
  pair('Hours taught', `${Math.floor(p.minutesTaught / 60)} h ${p.minutesTaught % 60} min`);
  pair(
    'Status',
    p.paidAt
      ? `Paid on ${p.paidAt.slice(0, 10)}${p.paymentReference ? ` (ref ${p.paymentReference})` : ''}`
      : p.periodStatus === 'draft'
        ? 'Draft'
        : 'Finalised, not yet paid',
  );
  doc.moveDown(0.8);

  // the lines
  const cols = [
    { label: 'Description', x: MARGIN, w: 290, align: 'left' as const },
    { label: 'Minutes', x: MARGIN + 290, w: 55, align: 'right' as const },
    { label: 'Rate / hour', x: MARGIN + 345, w: 80, align: 'right' as const },
    { label: 'Amount', x: MARGIN + 425, w: 90, align: 'right' as const },
  ];
  let y = doc.y;
  const row = (cells: string[], bold: boolean) => {
    const h = Math.max(14, doc.heightOfString(cells[0] ?? '', { width: cols[0]!.w - 4 }) + 3);
    if (y + h > doc.page.height - 120) {
      doc.addPage();
      y = MARGIN;
    }
    cols.forEach((c, i) =>
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9)
        .fillColor('#000000')
        .text(cells[i] ?? '', c.x + 2, y, { width: c.w - 4, align: c.align }),
    );
    y += h;
  };
  row(
    cols.map((c) => c.label),
    true,
  );
  doc
    .moveTo(MARGIN, y)
    .lineTo(MARGIN + w, y)
    .strokeColor('#cccccc')
    .stroke();
  y += 3;
  for (const l of p.lines) {
    row(
      [
        l.description,
        l.minutes != null ? String(l.minutes) : '',
        l.ratePerHourPaise != null ? inr(l.ratePerHourPaise) : '',
        inr(l.amountPaise),
      ],
      false,
    );
  }
  doc
    .moveTo(MARGIN, y + 2)
    .lineTo(MARGIN + w, y + 2)
    .strokeColor('#cccccc')
    .stroke();
  y += 10;

  const total = (label: string, value: string, bold = false) => {
    doc
      .font(bold ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(bold ? 11 : 9.5)
      .fillColor('#000000');
    doc.text(label, MARGIN + 300, y, { width: 125, align: 'right' });
    doc.text(value, MARGIN + 425, y, { width: 90, align: 'right' });
    y += bold ? 18 : 14;
  };
  total('Earned', inr(p.grossPaise));
  total('Bonuses and deductions', inr(p.adjustmentsPaise));
  total('Net pay', inr(p.netPaise), true);
  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor(GREY)
    .text(amountInWords(Math.max(0, p.netPaise)), MARGIN, y + 4, { width: w });
  doc
    .moveDown(2)
    .font('Helvetica-Oblique')
    .fontSize(7.5)
    .fillColor(GREY)
    .text('This is a computer-generated payslip.', MARGIN);
  doc.end();
  return done;
}
