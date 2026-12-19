import PDFDocument from 'pdfkit';
import { amountInWords } from '@dsms/shared';
import { inr, longDate } from './format';
import type { PdfSchool } from './invoice';

export interface ReceiptInput {
  school: PdfSchool;
  receiptNumber: string;
  /** school-local date, YYYY-MM-DD */
  date: string;
  payerName: string;
  learnerName: string;
  learnerCode: string;
  method: string;
  reference: string | null;
  amountPaise: number;
  refundedPaise: number;
  /** what the money was spent on */
  invoices: { invoiceNumber: string; amountPaise: number }[];
}

const MARGIN = 40;
const CONTENT_W = 595.28 - MARGIN * 2;
const GREY = '#555555';

/** The payment receipt: made on demand from the stored payment. */
export function renderReceiptPdf(r: ReceiptInput): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A5', margin: MARGIN, info: { Title: r.receiptNumber } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const w = doc.page.width - MARGIN * 2;
  doc.font('Helvetica-Bold').fontSize(14).text(r.school.legalName, MARGIN, MARGIN, { width: w });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(GREY)
    .text([r.school.address, r.school.city, r.school.pincode].filter(Boolean).join(', '), {
      width: w,
    });
  if (r.school.gstin) doc.text(`GSTIN: ${r.school.gstin}`);
  doc
    .moveDown(0.8)
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor('#000000')
    .text('PAYMENT RECEIPT', { width: w });
  doc.moveDown(0.5);

  const row = (k: string, v: string) => {
    const y = doc.y;
    doc.font('Helvetica').fontSize(8.5).fillColor(GREY).text(k, MARGIN, y, { width: 90 });
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#000000')
      .text(v, MARGIN + 90, y, { width: w - 90 });
    doc.y = Math.max(doc.y, y + 14);
  };
  row('Receipt no.', r.receiptNumber);
  row('Date', longDate(r.date));
  row('Received from', r.payerName);
  row('For learner', `${r.learnerName} (${r.learnerCode})`);
  row('Method', r.method.replace('_', ' '));
  if (r.reference) row('Reference', r.reference);
  doc.moveDown(0.5);
  doc.font('Helvetica-Bold').fontSize(16).text(inr(r.amountPaise), MARGIN, doc.y, { width: w });
  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor(GREY)
    .text(amountInWords(r.amountPaise), { width: w });
  if (r.invoices.length > 0) {
    doc.moveDown(0.8).font('Helvetica-Bold').fontSize(9).fillColor('#000000').text('Paid towards');
    for (const i of r.invoices) {
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(GREY)
        .text(`${i.invoiceNumber}    ${inr(i.amountPaise)}`);
    }
  }
  if (r.refundedPaise > 0) {
    doc
      .moveDown(0.6)
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#000000')
      .text(`Of this, ${inr(r.refundedPaise)} has been refunded.`);
  }
  doc
    .moveDown(1)
    .font('Helvetica-Oblique')
    .fontSize(7.5)
    .fillColor(GREY)
    .text('This is a computer-generated receipt. No signature is needed.', { width: CONTENT_W });
  doc.end();
  return done;
}
