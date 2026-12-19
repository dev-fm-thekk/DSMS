import PDFDocument from 'pdfkit';
import { longDate } from './format';
import type { PdfSchool } from './invoice';

export interface ReportPdfInput {
  school: PdfSchool;
  title: string;
  /** school-local dates, YYYY-MM-DD */
  from: string;
  to: string;
  columns: string[];
  rows: (string | number)[][];
}

const MARGIN = 30;

/**
 * A report as a table, landscape, header repeated on every page, page numbers at the foot. Column widths follow the
 * longest value in each column (within limits); anything wider is cut with "...".
 */
export function renderReportPdf(r: ReportPdfInput): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: MARGIN,
    bufferPages: true,
    info: { Title: r.title },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const width = doc.page.width - MARGIN * 2;
  const bottom = doc.page.height - MARGIN - 18;

  // widths: the longest text in the column, kept between 40 and 200 points, then scaled to fit the page
  const FONT = 7.5;
  doc.font('Helvetica').fontSize(FONT);
  const natural = r.columns.map((c, i) =>
    Math.min(
      200,
      Math.max(
        40,
        ...[c, ...r.rows.map((row) => String(row[i] ?? ''))].map((s) => doc.widthOfString(s) + 8),
      ),
    ),
  );
  const scale = width / natural.reduce((a, b) => a + b, 0);
  const widths = natural.map((n) => n * scale);
  const right = r.columns.map((c) => /\(Rs\)|^Days|^Amount/i.test(c));

  doc
    .font('Helvetica-Bold')
    .fontSize(14)
    .fillColor('#000000')
    .text(r.school.legalName, MARGIN, MARGIN);
  doc.font('Helvetica-Bold').fontSize(11).text(r.title);
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#555555')
    .text(
      `${longDate(r.from)} to ${longDate(r.to)}   ·   ${r.rows.length} row${r.rows.length === 1 ? '' : 's'}`,
    );
  let y = doc.y + 8;

  const drawRow = (cells: string[], bold: boolean) => {
    let x = MARGIN;
    cells.forEach((cell, i) => {
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(FONT)
        .fillColor('#000000');
      doc.text(cell, x + 5, y, {
        width: widths[i]! - 10,
        align: right[i] ? 'right' : 'left',
        lineBreak: false,
        ellipsis: true,
      });
      x += widths[i]!;
    });
    y += 13;
  };
  const header = () => {
    drawRow(r.columns, true);
    doc
      .moveTo(MARGIN, y - 2)
      .lineTo(MARGIN + width, y - 2)
      .strokeColor('#999999')
      .stroke();
  };
  header();
  if (r.rows.length === 0) {
    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#555555')
      .text('Nothing to show for these dates.', MARGIN, y + 6);
  }
  for (const row of r.rows) {
    if (y > bottom) {
      doc.addPage();
      y = MARGIN;
      header();
    }
    drawRow(
      row.map((c) => String(c)),
      false,
    );
  }

  // Page numbers go in the bottom margin. Text below the margin would make PDFKit add a blank page, so the margin is
  // lowered to zero while the number is written.
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(pages.start + i);
    const margin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#777777')
      .text(`Page ${i + 1} of ${pages.count}`, MARGIN, doc.page.height - MARGIN + 4, {
        width,
        align: 'right',
        lineBreak: false,
      });
    doc.page.margins.bottom = margin;
  }
  doc.end();
  return done;
}
