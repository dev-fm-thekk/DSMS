import PDFDocument from 'pdfkit';

export interface AgreementPdfInput {
  schoolName: string;
  schoolAddress: string;
  title: string;
  sections: { heading: string; body: string }[];
  signature: {
    image: Buffer;
    signerName: string;
    relation: 'self' | 'guardian';
    learnerName: string;
    signedAtText: string;
    method: string;
  };
  contentHash: string;
}

const MARGIN = 54;

/**
 * Renders the signed agreement. Built-in Helvetica only (WinAnsi), so text is plain ASCII with "Rs." for rupees.
 * Returns the whole PDF in memory (an agreement is a page or two).
 */
export function renderAgreementPdf(a: AgreementPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      info: { Title: a.title, Author: a.schoolName, Subject: 'Signed enrollment agreement' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(16).text(a.schoolName, { align: 'left' });
    doc.font('Helvetica').fontSize(9).fillColor('#555555').text(a.schoolAddress);
    doc.moveDown(0.8).fillColor('#000000');
    doc.font('Helvetica-Bold').fontSize(13).text(a.title);
    doc.moveDown(0.6);

    for (const s of a.sections) {
      doc.font('Helvetica-Bold').fontSize(10.5).text(s.heading);
      doc.font('Helvetica').fontSize(10).text(s.body, { lineGap: 2 });
      doc.moveDown(0.6);
    }

    if (doc.y > doc.page.height - 220) doc.addPage();
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(10.5).text('Signed');
    const top = doc.y + 4;
    try {
      doc.image(a.signature.image, MARGIN, top, { fit: [220, 80] });
    } catch {
      doc
        .font('Helvetica-Oblique')
        .fontSize(9)
        .text('[signature image could not be drawn]', MARGIN, top);
    }
    doc.y = top + 88;
    doc.x = MARGIN;
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(
        `${a.signature.signerName}${a.signature.relation === 'guardian' ? ` (parent or guardian of ${a.signature.learnerName})` : ''}`,
      );
    doc
      .fontSize(9)
      .fillColor('#555555')
      .text(`Signed on ${a.signature.signedAtText}. ${a.signature.method}`);
    doc.moveDown(0.8).fontSize(7.5).text(`Document fingerprint (SHA-256): ${a.contentHash}`);
    doc.end();
  });
}
