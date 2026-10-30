import { describe, it, expect } from 'vitest';
import { calculateGstTax, generateInvoicePdfBuffer } from '../src/domain/gst-tax.js';
import type { InvoiceDoc } from '../src/domain/invoice.js';

describe('GST Tax Calculation (F18)', () => {
  const sellerStateCode = '27'; // Maharashtra

  it('calculates 9% CGST + 9% SGST for intra-state buyer (same state code 27)', () => {
    // ₹1,000 = 100,000 paise
    const result = calculateGstTax({
      subtotalPaise: 100000,
      buyerGstin: '27ABCDE1234F1Z5',
      sellerStateCode,
    });

    expect(result.taxType).toBe('cgst_sgst');
    expect(result.cgstRate).toBe(0.09);
    expect(result.cgstAmountPaise).toBe(9000); // 9% of 100,000 = 9,000 paise
    expect(result.sgstRate).toBe(0.09);
    expect(result.sgstAmountPaise).toBe(9000); // 9% of 100,000 = 9,000 paise
    expect(result.igstRate).toBe(0);
    expect(result.igstAmountPaise).toBe(0);
    expect(result.totalTaxPaise).toBe(18000); // 18,000 paise = ₹180
    expect(result.totalAmountPaise).toBe(118000); // ₹1,180
  });

  it('calculates 18% IGST for inter-state buyer (e.g. Karnataka state code 29)', () => {
    // ₹2,000 = 200,000 paise
    const result = calculateGstTax({
      subtotalPaise: 200000,
      buyerGstin: '29ABCDE1234F1Z5',
      sellerStateCode,
    });

    expect(result.taxType).toBe('igst');
    expect(result.cgstRate).toBe(0);
    expect(result.cgstAmountPaise).toBe(0);
    expect(result.sgstRate).toBe(0);
    expect(result.sgstAmountPaise).toBe(0);
    expect(result.igstRate).toBe(0.18);
    expect(result.igstAmountPaise).toBe(36000); // 18% of 200,000 = 36,000 paise
    expect(result.totalTaxPaise).toBe(36000);
    expect(result.totalAmountPaise).toBe(236000); // ₹2,360
  });

  it('defaults to IGST for unstated buyer outside home state', () => {
    const result = calculateGstTax({
      subtotalPaise: 50000,
      buyerStateCode: '07', // Delhi
      sellerStateCode,
    });

    expect(result.taxType).toBe('igst');
    expect(result.igstAmountPaise).toBe(9000);
  });

  it('renders valid PDF buffer for an invoice', async () => {
    const mockInvoice: InvoiceDoc = {
      id: 'inv_test_001',
      tenantId: 'tenant_1',
      invoiceNumber: 'OB-2627-00001',
      status: 'paid',
      customerName: 'Acme Technologies Pvt Ltd',
      customerAddress: 'Bangalore, Karnataka, India',
      customerGstin: '29ABCDE1234F1Z5',
      taxType: 'igst',
      cgstRate: 0,
      cgstAmountPaise: 0,
      sgstRate: 0,
      sgstAmountPaise: 0,
      igstRate: 0.18,
      igstAmountPaise: 35820,
      subtotalPaise: 199000,
      totalTaxPaise: 35820,
      totalAmountPaise: 234820,
      items: [
        {
          description: 'OneBridge Grid Starter Plan (10 seats)',
          hsnSac: '998313',
          quantity: 10,
          unitPricePaise: 19900,
          amountPaise: 199000,
        },
      ],
      financialYear: '2026-2027',
      issuedAt: new Date(),
      paidAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const pdfBuffer = await generateInvoicePdfBuffer(mockInvoice);
    expect(Buffer.isBuffer(pdfBuffer)).toBe(true);
    expect(pdfBuffer.length).toBeGreaterThan(500);
    // PDF header starts with %PDF-
    expect(pdfBuffer.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
