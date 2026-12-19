import PDFDocument from 'pdfkit';
import { amountInWords, type CreditNote, type Invoice } from '@dsms/shared';
import { inr, longDate } from './format';

export interface PdfSchool {
  legalName: string;
  displayName: string;
  address: string;
  city: string | null;
  pincode: string | null;
  gstin: string | null;
  phone: string | null;
}

const MARGIN = 40;
const PAGE_W = 595.28;
const CONTENT_W = PAGE_W - MARGIN * 2;
const GREY = '#555555';
const LINE = '#cccccc';

const where = (s: PdfSchool) => [s.address, s.city, s.pincode].filter(Boolean).join(', ');

function start(title: string): { doc: PDFKit.PDFDocument; done: Promise<Buffer> } {
  const doc = new PDFDocument({ size: 'A4', margin: MARGIN, info: { Title: title } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  return { doc, done };
}

function header(doc: PDFKit.PDFDocument, school: PdfSchool, title: string): void {
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#000000')
    .text(school.legalName, MARGIN, MARGIN, { width: CONTENT_W - 150 });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(GREY)
    .text(where(school), { width: CONTENT_W - 150 });
  if (school.gstin) doc.text(`GSTIN: ${school.gstin}`);
  if (school.phone) doc.text(`Phone: ${school.phone}`);
  doc
    .font('Helvetica-Bold')
    .fontSize(16)
    .fillColor('#000000')
    .text(title, MARGIN + CONTENT_W - 150, MARGIN, { width: 150, align: 'right' });
  doc.y = Math.max(doc.y, MARGIN + 60);
  doc
    .moveTo(MARGIN, doc.y + 4)
    .lineTo(MARGIN + CONTENT_W, doc.y + 4)
    .strokeColor(LINE)
    .stroke();
  doc.y += 12;
  doc.x = MARGIN;
}

/** label: value pairs in two columns */
function pairs(doc: PDFKit.PDFDocument, left: [string, string][], right: [string, string][]): void {
  const top = doc.y;
  const draw = (rows: [string, string][], x: number, w: number) => {
    let y = top;
    for (const [k, v] of rows) {
      doc.font('Helvetica').fontSize(8.5).fillColor(GREY).text(k, x, y, { width: 80 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#000000')
        .text(v, x + 80, y, { width: w - 80 });
      y = Math.max(y + 13, doc.y + 2);
    }
    return y;
  };
  const a = draw(left, MARGIN, CONTENT_W / 2 - 10);
  const b = draw(right, MARGIN + CONTENT_W / 2 + 10, CONTENT_W / 2 - 10);
  doc.y = Math.max(a, b) + 6;
  doc.x = MARGIN;
}

function stamp(doc: PDFKit.PDFDocument, text: string): void {
  doc.save();
  doc.rotate(-30, { origin: [PAGE_W / 2, 400] });
  doc
    .font('Helvetica-Bold')
    .fontSize(80)
    .fillColor('#e8e8e8')
    .text(text, 80, 360, { width: PAGE_W - 160, align: 'center' });
  doc.restore();
  doc.fillColor('#000000');
}

function totalsRow(doc: PDFKit.PDFDocument, label: string, value: string, bold = false): void {
  const y = doc.y;
  doc
    .font(bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(bold ? 10.5 : 9)
    .fillColor('#000000');
  doc.text(label, MARGIN + CONTENT_W - 260, y, { width: 150, align: 'right' });
  doc.text(value, MARGIN + CONTENT_W - 100, y, { width: 100, align: 'right' });
  doc.y = y + (bold ? 16 : 13);
}

const COLS = [
  { key: 'no', label: '#', w: 18, align: 'left' as const },
  { key: 'desc', label: 'Description', w: 188, align: 'left' as const },
  { key: 'sac', label: 'SAC', w: 44, align: 'left' as const },
  { key: 'qty', label: 'Qty', w: 28, align: 'right' as const },
  { key: 'rate', label: 'Rate', w: 62, align: 'right' as const },
  { key: 'taxable', label: 'Taxable', w: 62, align: 'right' as const },
  { key: 'gst', label: 'GST', w: 50, align: 'right' as const },
  { key: 'total', label: 'Amount', w: 63, align: 'right' as const },
];

function linesTable(doc: PDFKit.PDFDocument, invoice: Invoice): void {
  let y = doc.y;
  const draw = (cells: Record<string, string>, bold: boolean, height: number) => {
    let x = MARGIN;
    for (const c of COLS) {
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .fillColor('#000000');
      doc.text(cells[c.key] ?? '', x + 2, y, { width: c.w - 4, align: c.align });
      x += c.w;
    }
    y += height;
  };
  draw(Object.fromEntries(COLS.map((c) => [c.key, c.label])), true, 14);
  doc
    .moveTo(MARGIN, y - 2)
    .lineTo(MARGIN + CONTENT_W, y - 2)
    .strokeColor(LINE)
    .stroke();
  for (const [n, l] of invoice.lines.entries()) {
    const gst = l.cgstPaise + l.sgstPaise + l.igstPaise;
    const rowHeight = Math.max(
      14,
      doc.heightOfString(l.description, { width: COLS[1]!.w - 4 }) + 4,
    );
    if (y + rowHeight > doc.page.height - 200) {
      doc.addPage();
      y = MARGIN;
    }
    draw(
      {
        no: String(n + 1),
        desc:
          l.description +
          (l.lineType === 'government_fee' ? ' (government fee, collected on your behalf)' : ''),
        sac: l.sacCode ?? '',
        qty: String(l.quantity),
        rate: inr(l.unitPricePaise),
        taxable: inr(l.taxableValuePaise),
        gst: l.taxTreatment === 'taxable' ? `${inr(gst)}\n@${l.gstRateBps / 100}%` : '-',
        total: inr(l.lineTotalPaise),
      },
      false,
      rowHeight + (l.taxTreatment === 'taxable' ? 8 : 0),
    );
  }
  doc
    .moveTo(MARGIN, y)
    .lineTo(MARGIN + CONTENT_W, y)
    .strokeColor(LINE)
    .stroke();
  doc.y = y + 8;
  doc.x = MARGIN;
}

/** The tax invoice. Made on demand from the stored invoice, so the payment lines are always current. */
export function renderInvoicePdf(school: PdfSchool, invoice: Invoice): Promise<Buffer> {
  const { doc, done } = start(invoice.invoiceNumber ?? 'Invoice');
  if (invoice.status === 'draft') stamp(doc, 'DRAFT');
  if (invoice.status === 'void') stamp(doc, 'VOID');
  header(doc, school, school.gstin ? 'TAX INVOICE' : 'INVOICE');

  pairs(
    doc,
    [
      ['Invoice no.', invoice.invoiceNumber ?? '(draft)'],
      ['Date', invoice.issueDate ? longDate(invoice.issueDate) : '-'],
      ['Due date', invoice.dueDate ? longDate(invoice.dueDate) : '-'],
      ['Place of supply', `${invoice.placeOfSupplyName} (${invoice.placeOfSupplyState})`],
    ],
    [
      ['Billed to', invoice.billTo.name],
      ...(invoice.billTo.phone ? ([['Phone', invoice.billTo.phone]] as [string, string][]) : []),
      ...(invoice.billTo.address
        ? ([['Address', invoice.billTo.address]] as [string, string][])
        : []),
      ...(invoice.billTo.gstin ? ([['GSTIN', invoice.billTo.gstin]] as [string, string][]) : []),
      ['Learner', `${invoice.learner.fullName} (${invoice.learner.code})`],
    ],
  );
  linesTable(doc, invoice);

  if (doc.y > doc.page.height - 230) doc.addPage();
  totalsRow(doc, 'Taxable value', inr(invoice.taxableValuePaise));
  if (invoice.cgstPaise > 0) totalsRow(doc, 'CGST', inr(invoice.cgstPaise));
  if (invoice.sgstPaise > 0) totalsRow(doc, 'SGST', inr(invoice.sgstPaise));
  if (invoice.igstPaise > 0) totalsRow(doc, 'IGST', inr(invoice.igstPaise));
  if (invoice.nonTaxablePaise > 0)
    totalsRow(doc, 'Government fees (no GST)', inr(invoice.nonTaxablePaise));
  if (invoice.roundOffPaise !== 0) totalsRow(doc, 'Round off', inr(invoice.roundOffPaise));
  totalsRow(doc, 'Total', inr(invoice.totalPaise), true);
  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor(GREY)
    .text(amountInWords(invoice.totalPaise), MARGIN, doc.y + 2, { width: CONTENT_W });
  doc.moveDown(0.8);

  if (invoice.status !== 'draft') {
    totalsRow(doc, 'Paid', inr(invoice.paidPaise));
    if (invoice.creditedPaise > 0) totalsRow(doc, 'Credited', inr(invoice.creditedPaise));
    totalsRow(doc, 'Balance due', inr(invoice.balancePaise), true);
  }
  if (invoice.payments.length > 0) {
    doc
      .moveDown(0.6)
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#000000')
      .text('Payments received', MARGIN);
    for (const p of invoice.payments) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(GREY)
        .text(
          `${p.receiptNumber}   ${p.receivedAt.slice(0, 10)}   ${p.method.replace('_', ' ')}   ${inr(p.amountPaise)}`,
          MARGIN,
        );
    }
  }
  if (invoice.notes)
    doc
      .moveDown(0.6)
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(GREY)
      .text(`Note: ${invoice.notes}`, MARGIN);
  doc
    .moveDown(1)
    .font('Helvetica-Oblique')
    .fontSize(7.5)
    .fillColor(GREY)
    .text('This is a computer-generated document.', MARGIN);
  doc.end();
  return done;
}

/** The credit note against an invoice. */
export function renderCreditNotePdf(
  school: PdfSchool,
  note: CreditNote,
  invoice: Pick<Invoice, 'invoiceNumber' | 'billTo' | 'learner'>,
): Promise<Buffer> {
  const { doc, done } = start(note.creditNoteNumber);
  header(doc, school, 'CREDIT NOTE');
  pairs(
    doc,
    [
      ['Credit note no.', note.creditNoteNumber],
      ['Date', note.issuedAt.slice(0, 10)],
      ['Against invoice', invoice.invoiceNumber ?? ''],
    ],
    [
      ['Billed to', invoice.billTo.name],
      ['Learner', `${invoice.learner.fullName} (${invoice.learner.code})`],
    ],
  );
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#000000').text('Reason', MARGIN);
  doc.font('Helvetica').fontSize(9.5).text(note.reason, MARGIN, doc.y, { width: CONTENT_W });
  doc.moveDown(1);
  totalsRow(doc, 'Taxable value', inr(note.taxableValuePaise));
  if (note.cgstPaise > 0) totalsRow(doc, 'CGST', inr(note.cgstPaise));
  if (note.sgstPaise > 0) totalsRow(doc, 'SGST', inr(note.sgstPaise));
  if (note.igstPaise > 0) totalsRow(doc, 'IGST', inr(note.igstPaise));
  if (note.nonTaxablePaise > 0)
    totalsRow(doc, 'Government fees (no GST)', inr(note.nonTaxablePaise));
  totalsRow(doc, 'Credit total', inr(note.totalPaise), true);
  doc
    .font('Helvetica-Oblique')
    .fontSize(8.5)
    .fillColor(GREY)
    .text(amountInWords(note.totalPaise), MARGIN, doc.y + 2, { width: CONTENT_W });
  if (note.refundedPaise > 0)
    doc
      .moveDown(0.8)
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#000000')
      .text(`Refunded to the payer: ${inr(note.refundedPaise)}`, MARGIN);
  doc
    .moveDown(1)
    .font('Helvetica-Oblique')
    .fontSize(7.5)
    .fillColor(GREY)
    .text('This is a computer-generated document.', MARGIN);
  doc.end();
  return done;
}
