/**
 * GST Invoice domain model and financial year calculations (F18).
 */

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'void' | 'credited';
export type InvoiceTaxType = 'cgst_sgst' | 'igst';

export interface InvoiceItem {
  description: string;
  hsnSac: string;
  quantity: number;
  unitPricePaise: number;
  amountPaise: number;
}

export interface InvoiceDoc {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  subscriptionId?: string;
  status: InvoiceStatus;
  customerName: string;
  customerAddress?: string;
  customerGstin?: string;
  customerEmail?: string;
  taxType: InvoiceTaxType;
  cgstRate: number;
  cgstAmountPaise: number;
  sgstRate: number;
  sgstAmountPaise: number;
  igstRate: number;
  igstAmountPaise: number;
  subtotalPaise: number;
  totalTaxPaise: number;
  totalAmountPaise: number;
  items: InvoiceItem[];
  pdfUrl?: string;
  financialYear: string;
  issuedAt: Date;
  paidAt?: Date;
  creditedInvoiceId?: string; // If this invoice is a credit note, points to original invoice
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Returns Indian financial year information for any date.
 * In India, FY runs from April 1 to March 31.
 * e.g., October 2026 -> FY 2026-2027, code '2627'
 * e.g., February 2027 -> FY 2026-2027, code '2627'
 * e.g., April 2027 -> FY 2027-2028, code '2728'
 */
export function getFinancialYear(date: Date = new Date()): { financialYear: string; code: string } {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth(); // 0-indexed: 0 = Jan, 2 = Mar, 3 = Apr

  let startYear = year;
  let endYear = year + 1;

  if (month < 3) {
    // Jan, Feb, Mar belong to previous calendar year's FY
    startYear = year - 1;
    endYear = year;
  }

  const startYearShort = String(startYear % 100).padStart(2, '0');
  const endYearShort = String(endYear % 100).padStart(2, '0');

  return {
    financialYear: `${startYear}-${endYear}`,
    code: `${startYearShort}${endYearShort}`,
  };
}

export function getFinancialYearCode(date: Date = new Date()): string {
  return getFinancialYear(date).code;
}
