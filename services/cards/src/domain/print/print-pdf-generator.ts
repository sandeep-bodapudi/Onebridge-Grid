import PDFDocument from 'pdfkit';
import { mmToPt, CANVAS_WIDTH_MM, CANVAS_HEIGHT_MM, BLEED_MM } from './card-dimensions.js';
import type { GeneratedCardProof } from './proof-generator.js';

export interface GeneratePrintPdfParams {
  proof: GeneratedCardProof;
  expectedProofHash?: string;
}

/**
 * Draws print production crop tick marks at bleed boundaries.
 * Bleed: 3 mm (~8.5 pt) from canvas edges.
 */
function drawCropMarks(doc: PDFKit.PDFDocument, widthPt: number, heightPt: number, bleedPt: number) {
  doc.save();
  doc.lineWidth(0.25);
  doc.strokeColor('#888888');

  const tickLen = 6; // pt

  // Top-left
  doc.moveTo(bleedPt, 0).lineTo(bleedPt, tickLen).stroke();
  doc.moveTo(0, bleedPt).lineTo(tickLen, bleedPt).stroke();

  // Top-right
  doc.moveTo(widthPt - bleedPt, 0).lineTo(widthPt - bleedPt, tickLen).stroke();
  doc.moveTo(widthPt, bleedPt).lineTo(widthPt - tickLen, bleedPt).stroke();

  // Bottom-left
  doc.moveTo(bleedPt, heightPt).lineTo(bleedPt, heightPt - tickLen).stroke();
  doc.moveTo(0, heightPt - bleedPt).lineTo(tickLen, heightPt - bleedPt).stroke();

  // Bottom-right
  doc.moveTo(widthPt - bleedPt, heightPt).lineTo(widthPt - bleedPt, heightPt - tickLen).stroke();
  doc.moveTo(widthPt, heightPt - bleedPt).lineTo(widthPt - tickLen, heightPt - bleedPt).stroke();

  doc.restore();
}

/**
 * Generates a 2-page print production PDF buffer (Page 1 = Front, Page 2 = Back)
 * at 300 DPI vector resolution with 3mm bleed and standard crop marks.
 */
export async function generatePrintPdfBuffer(params: GeneratePrintPdfParams): Promise<Buffer> {
  const { proof, expectedProofHash } = params;

  if (expectedProofHash && proof.proofHash !== expectedProofHash) {
    throw new Error(
      `Proof hash mismatch: expected ${expectedProofHash}, got ${proof.proofHash}`
    );
  }

  const widthPt = mmToPt(CANVAS_WIDTH_MM); // ~272.13 pt
  const heightPt = mmToPt(CANVAS_HEIGHT_MM); // ~170.08 pt
  const bleedPt = mmToPt(BLEED_MM); // ~8.5 pt

  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: [widthPt, heightPt],
        margin: 0,
        info: {
          Title: `OneBridge Grid NFC Print Proof - ${proof.proofHash.substring(0, 8)}`,
          Author: 'OneBridge Grid Print Production Engine',
          Subject: `Printed Business Card (${proof.family} / ${proof.material})`,
          Keywords: 'NFC, Print, 300DPI, Bleed, CropMarks',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      // PAGE 1: FRONT
      // Background based on family & material
      if (proof.material === 'wood') {
        doc.rect(0, 0, widthPt, heightPt).fill('#D8BC94');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#E4D2B8');
        doc.fillColor('#2A2521');
        doc.fontSize(8).text('WOOD LASER-ENGRAVED PROOF', bleedPt + 15, bleedPt + 15);
      } else if (proof.material === 'metal') {
        doc.rect(0, 0, widthPt, heightPt).fill('#1A1A1C');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#222226');
        doc.fillColor('#E5E7EB');
        doc.fontSize(8).text('METAL TITANIUM ENGRAVED PROOF', bleedPt + 15, bleedPt + 15);
      } else if (proof.family === 'owner_leadership') {
        doc.rect(0, 0, widthPt, heightPt).fill('#131213');
        doc.fillColor('#FAF7F2');
        doc.fontSize(8).text('EXECUTIVE LEADERSHIP PROOF', bleedPt + 15, bleedPt + 15);
      } else if (proof.family === 'medium_employee') {
        doc.rect(0, 0, widthPt, heightPt).fill('#1B2A4A');
        doc.fillColor('#FFFFFF');
        doc.fontSize(8).text('BUSINESS EMPLOYEE PROOF', bleedPt + 15, bleedPt + 15);
      } else {
        doc.rect(0, 0, widthPt, heightPt).fill('#FAF7F2');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#FFFFFF');
        doc.fillColor('#131213');
        doc.fontSize(8).text('SMALL BUSINESS PROOF', bleedPt + 15, bleedPt + 15);
      }

      // Metadata watermark on margin
      doc.fillColor('#9CA3AF').fontSize(5).text(
        `SHA-256: ${proof.proofHash} | Bleed: 3mm | Trim: 90x54mm`,
        bleedPt + 15,
        heightPt - bleedPt - 10
      );

      drawCropMarks(doc, widthPt, heightPt, bleedPt);

      // PAGE 2: BACK
      doc.addPage({ size: [widthPt, heightPt], margin: 0 });

      if (proof.material === 'wood') {
        doc.rect(0, 0, widthPt, heightPt).fill('#D8BC94');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#E4D2B8');
      } else if (proof.material === 'metal') {
        doc.rect(0, 0, widthPt, heightPt).fill('#1A1A1C');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#222226');
        doc.fillColor('#F87171').fontSize(6).text(
          'QR-only: NFC is not guaranteed on metal cards',
          bleedPt + 15,
          heightPt - bleedPt - 16,
          { align: 'center', width: widthPt - 2 * bleedPt - 30 }
        );
      } else if (proof.family === 'owner_leadership') {
        doc.rect(0, 0, widthPt, heightPt).fill('#131213');
      } else {
        doc.rect(0, 0, widthPt, heightPt).fill('#FAF7F2');
        doc.roundedRect(bleedPt, bleedPt, widthPt - 2 * bleedPt, heightPt - 2 * bleedPt, mmToPt(3)).fill('#FFFFFF');
      }

      // Draw QR stage plate (25mm for small_business, 20mm for others)
      const qrBoxMm = proof.family === 'small_business' ? 25 : 20;
      const qrBoxPt = mmToPt(qrBoxMm);
      const qrStageX = (widthPt - qrBoxPt) / 2;
      const qrStageY = (heightPt - qrBoxPt) / 2;

      doc.roundedRect(qrStageX, qrStageY, qrBoxPt, qrBoxPt, 2).fill('#FFFFFF');
      doc.roundedRect(qrStageX, qrStageY, qrBoxPt, qrBoxPt, 2).strokeColor('#D1D5DB').lineWidth(0.3).stroke();

      doc.fillColor('#131213').fontSize(6).text(
        'Scan to save contact / संपर्क सहेजने के लिए स्कैन करें',
        bleedPt + 10,
        heightPt - bleedPt - 10,
        { align: 'center', width: widthPt - 2 * bleedPt - 20 }
      );

      drawCropMarks(doc, widthPt, heightPt, bleedPt);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
