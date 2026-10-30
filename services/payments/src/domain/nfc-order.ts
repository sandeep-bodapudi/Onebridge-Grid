import type { NfcMaterial, NfcDesignFamily, NfcOrderStatus } from '@onebridge/api-contracts';
import { getFinancialYearCode } from './invoice.js';

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  recipientName?: string;
  phone?: string;
}

export interface CourierTracking {
  courier?: string;
  trackingNumber?: string;
  awbUrl?: string;
}

export interface NfcOrderItemDoc {
  seatId: string;
  cardId: string;
  material: NfcMaterial;
  family: NfcDesignFamily;
  proofId: string;
  proofHash: string;
  unitPricePaise: number;
  isReplacement?: boolean;
}

export interface NfcOrderDoc {
  id: string;
  tenantId: string;
  orderNumber: string;
  items: NfcOrderItemDoc[];
  subtotalPaise: number;
  discountPaise: number;
  taxPaise: number;
  totalPaise: number;
  shippingAddress: ShippingAddress;
  status: NfcOrderStatus;
  tracking?: CourierTracking;
  invoiceId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Formats sequential order numbers per financial year:
 * e.g., OB-NFC-2627-00001
 */
export function formatNfcOrderNumber(seq: number, date: Date = new Date()): string {
  const fyCode = getFinancialYearCode(date);
  const padded = String(seq).padStart(5, '0');
  return `OB-NFC-${fyCode}-${padded}`;
}
