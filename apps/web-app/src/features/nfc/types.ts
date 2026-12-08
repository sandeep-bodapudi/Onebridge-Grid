import type { NfcMaterial } from '@onebridge/shared/browser';

export type DesignFamily = 'small_business' | 'medium_employee' | 'owner_leadership';

export type NfcOrderStatus =
  | 'placed'
  | 'proof_approved'
  | 'printing'
  | 'encoding'
  | 'qc'
  | 'dispatched'
  | 'delivered'
  | 'cancelled';

export interface NfcOrderItem {
  cardId: string;
  seatId: string;
  cardName: string;
  material: NfcMaterial;
  designFamily: DesignFamily;
  unitPricePaise: number;
  proofHash?: string;
}

export interface ShippingAddress {
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface NfcOrder {
  id: string;
  orderNumber: string;
  tenantId: string;
  items: NfcOrderItem[];
  status: NfcOrderStatus;
  subtotalPaise: number;
  discountPaise: number;
  discountPercentage: number;
  taxPaise: number;
  totalPaise: number;
  shippingAddress: ShippingAddress;
  proofApprovedAt?: string;
  proofApprovedBy?: string;
  tracking?: {
    courier: string;
    trackingNumber: string;
    awbUrl?: string;
  };
  invoiceId?: string;
  createdAt: string;
}

export interface PhysicalCardChip {
  uid: string;
  tenantId: string;
  cardId: string;
  seatId: string;
  cardName: string;
  material: NfcMaterial;
  status: 'active' | 'disabled' | 'pending_activation';
  shortLinkCode: string;
  activatedAt?: string;
  disabledAt?: string;
  disabledReason?: string;
}

export interface NfcProof {
  id: string;
  cardId: string;
  proofHash: string;
  frontSvg: string;
  backSvg: string;
  bleedMm: number;
  trimWidthMm: number;
  trimHeightMm: number;
  approved: boolean;
  approvedAt?: string;
}
