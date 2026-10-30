import PDFDocument from 'pdfkit';
import { getLegalConfig } from '@onebridge/shared';
import type { InvoiceDoc, InvoiceTaxType } from './invoice.js';

export interface GstTaxCalculationParams {
  subtotalPaise: number;
  buyerGstin?: string;
  buyerStateCode?: string;
  sellerStateCode?: string;
}

export interface GstTaxCalculationResult {
  taxType: InvoiceTaxType;
  cgstRate: number;
  cgstAmountPaise: number;
  sgstRate: number;
  sgstAmountPaise: number;
  igstRate: number;
  igstAmountPaise: number;
  totalTaxPaise: number;
  totalAmountPaise: number;
}

export function extractStateCode(gstinOrState?: string): string | undefined {
  if (!gstinOrState) return undefined;
  const cleaned = gstinOrState.trim();
  if (cleaned.length >= 2 && /^\d{2}/.test(cleaned)) {
    return cleaned.substring(0, 2);
  }
  return undefined;
}

export function calculateGstTax({
  subtotalPaise,
  buyerGstin,
  buyerStateCode,
  sellerStateCode,
}: GstTaxCalculationParams): GstTaxCalculationResult {
  const effectiveSellerState = sellerStateCode || '27'; // Default Maharashtra
  const buyerState = extractStateCode(buyerGstin) || extractStateCode(buyerStateCode) || effectiveSellerState;

  const isIntraState = buyerState === effectiveSellerState;

  if (isIntraState) {
    const cgstRate = 0.09;
    const sgstRate = 0.09;
    const cgstAmountPaise = Math.round(subtotalPaise * cgstRate);
    const sgstAmountPaise = Math.round(subtotalPaise * sgstRate);
    const totalTaxPaise = cgstAmountPaise + sgstAmountPaise;

    return {
      taxType: 'cgst_sgst',
      cgstRate,
      cgstAmountPaise,
      sgstRate,
      sgstAmountPaise,
      igstRate: 0,
      igstAmountPaise: 0,
      totalTaxPaise,
      totalAmountPaise: subtotalPaise + totalTaxPaise,
    };
  }

  // Inter-state
  const igstRate = 0.18;
  const igstAmountPaise = Math.round(subtotalPaise * igstRate);

  return {
    taxType: 'igst',
    cgstRate: 0,
    cgstAmountPaise: 0,
    sgstRate: 0,
    sgstAmountPaise: 0,
    igstRate,
    igstAmountPaise,
    totalTaxPaise: igstAmountPaise,
    totalAmountPaise: subtotalPaise + igstAmountPaise,
  };
}

/**
 * Server-side PDF generation for GST Invoices via pdfkit (F18).
 * Renders statutory seller details, buyer GSTIN, SAC 998313, tax breakdown, and total.
 */
export async function generateInvoicePdfBuffer(invoice: InvoiceDoc): Promise<Buffer> {
  const legal = getLegalConfig();
  const sellerGstin = process.env.LEGAL_GSTIN || '27AAAAA0000A1Z5';

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    // Header / Brand
    doc.fontSize(20).font('Helvetica-Bold').fillColor('#f37021').text(legal.tradeName, { align: 'left' });
    doc.moveDown(0.2);
    doc.fontSize(10).font('Helvetica').fillColor('#444444').text(legal.entityName);
    doc.text(legal.registeredAddress);
    doc.text(`GSTIN: ${sellerGstin}${legal.cin ? ` | CIN: ${legal.cin}` : ''}`);
    doc.text(`Support: ${legal.supportEmail}`);

    doc.moveDown(1);
    doc.strokeColor('#cccccc').lineWidth(1).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(1);

    // Title & Invoice Meta
    const isCreditNote = invoice.invoiceNumber.startsWith('CN-') || invoice.status === 'credited';
    const docTitle = isCreditNote ? 'TAX CREDIT NOTE' : 'TAX INVOICE';

    doc.fontSize(16).font('Helvetica-Bold').fillColor('#131213').text(docTitle, { align: 'right' });
    doc.fontSize(10).font('Helvetica').fillColor('#444444');
    doc.text(`Number: ${invoice.invoiceNumber}`, { align: 'right' });
    doc.text(`Date: ${invoice.issuedAt.toISOString().split('T')[0]}`, { align: 'right' });
    doc.text(`Financial Year: ${invoice.financialYear}`, { align: 'right' });
    doc.text(`Status: ${invoice.status.toUpperCase()}`, { align: 'right' });

    doc.moveDown(1);

    // Bill To
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#131213').text('BILLED TO:');
    doc.fontSize(10).font('Helvetica').fillColor('#333333').text(invoice.customerName);
    if (invoice.customerAddress) {
      doc.text(invoice.customerAddress);
    }
    if (invoice.customerGstin) {
      doc.text(`GSTIN: ${invoice.customerGstin}`);
    }
    if (invoice.customerEmail) {
      doc.text(`Email: ${invoice.customerEmail}`);
    }

    doc.moveDown(1.5);

    // Table Header
    const tableTop = doc.y;
    doc.rect(40, tableTop, 515, 22).fill('#f5f5f5');
    doc.fillColor('#131213').font('Helvetica-Bold').fontSize(9);
    doc.text('DESCRIPTION', 50, tableTop + 6);
    doc.text('SAC', 290, tableTop + 6);
    doc.text('QTY', 350, tableTop + 6);
    doc.text('UNIT (INR)', 400, tableTop + 6);
    doc.text('AMOUNT (INR)', 470, tableTop + 6, { align: 'right', width: 75 });

    let itemY = tableTop + 26;
    doc.font('Helvetica').fontSize(9).fillColor('#333333');

    for (const item of invoice.items) {
      doc.text(item.description, 50, itemY, { width: 230 });
      doc.text(item.hsnSac, 290, itemY);
      doc.text(String(item.quantity), 350, itemY);
      doc.text((item.unitPricePaise / 100).toFixed(2), 400, itemY);
      doc.text((item.amountPaise / 100).toFixed(2), 470, itemY, { align: 'right', width: 75 });
      itemY += 20;
    }

    doc.moveDown(2);
    doc.strokeColor('#cccccc').lineWidth(1).moveTo(40, itemY).lineTo(555, itemY).stroke();

    // Summary section
    let summaryY = itemY + 10;
    const summaryLabelX = 350;
    const summaryValX = 470;
    const summaryValWidth = 75;

    doc.font('Helvetica').fontSize(9).fillColor('#444444');
    doc.text('Subtotal:', summaryLabelX, summaryY);
    doc.text(`INR ${(invoice.subtotalPaise / 100).toFixed(2)}`, summaryValX, summaryY, { align: 'right', width: summaryValWidth });
    summaryY += 16;

    if (invoice.taxType === 'cgst_sgst') {
      doc.text(`CGST (9%):`, summaryLabelX, summaryY);
      doc.text(`INR ${(invoice.cgstAmountPaise / 100).toFixed(2)}`, summaryValX, summaryY, { align: 'right', width: summaryValWidth });
      summaryY += 16;

      doc.text(`SGST (9%):`, summaryLabelX, summaryY);
      doc.text(`INR ${(invoice.sgstAmountPaise / 100).toFixed(2)}`, summaryValX, summaryY, { align: 'right', width: summaryValWidth });
      summaryY += 16;
    } else {
      doc.text(`IGST (18%):`, summaryLabelX, summaryY);
      doc.text(`INR ${(invoice.igstAmountPaise / 100).toFixed(2)}`, summaryValX, summaryY, { align: 'right', width: summaryValWidth });
      summaryY += 16;
    }

    doc.rect(340, summaryY, 215, 24).fill('#fff3eb');
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#f37021');
    doc.text('Total (incl. GST):', summaryLabelX, summaryY + 6);
    doc.text(`INR ${(invoice.totalAmountPaise / 100).toFixed(2)}`, summaryValX, summaryY + 6, { align: 'right', width: summaryValWidth });

    // Footer
    doc.fontSize(8).font('Helvetica').fillColor('#888888').text(
      'This is a computer-generated tax invoice. No signature required.',
      40,
      760,
      { align: 'center', width: 515 }
    );

    doc.end();
  });
}
