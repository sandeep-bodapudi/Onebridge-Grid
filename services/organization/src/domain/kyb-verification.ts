export type KybStatus = 'pending' | 'verified' | 'rejected';

export interface KybRegisteredAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface KybVerifiedData {
  gstin: string;
  legalName: string;
  tradeName?: string;
  status: 'Active' | 'Inactive';
  taxpayerType: string;
  state: string;
  verifiedAt: string;
}

export interface KybVerificationDoc {
  id: string;
  tenantId: string;
  legalBusinessName: string;
  tradeName?: string;
  pan: string;
  gstin: string;
  registeredAddress: KybRegisteredAddress;
  status: KybStatus;
  submittedAt: string;
  decidedAt?: string;
  decidedBy?: string;
  rejectionReason?: string;
  verifiedData?: KybVerifiedData;
  createdAt: string;
  updatedAt: string;
}

export interface SubmitKybInput {
  legalBusinessName: string;
  tradeName?: string;
  pan: string;
  gstin: string;
  registeredAddress: KybRegisteredAddress;
}

export interface DecideKybInput {
  decision: 'verified' | 'rejected';
  decidedBy: string;
  rejectionReason?: string;
}
