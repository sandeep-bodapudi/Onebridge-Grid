export type BuyerType = 'member' | 'company';
export type RequirementVisibility = 'matched_only' | 'public';
export type RequirementStatus = 'open' | 'closed' | 'expired';

export interface BudgetRange {
  minPaise?: number;
  maxPaise?: number;
  currency?: string;
  hideFromSuppliers?: boolean;
}

export interface RequirementProps {
  id: string;
  buyerType: BuyerType;
  buyerId?: string;
  tenantId?: string;
  buyerName: string;
  buyerCity?: string;
  isBuyerVerified: boolean;
  buyerAnonymous: boolean;
  title: string;
  industry: string;
  subCategory?: string;
  quantity?: number;
  unit?: string;
  deliveryCity: string;
  neededBy?: string;
  budgetRange?: BudgetRange;
  description: string;
  attachmentUrls?: string[];
  visibility: RequirementVisibility;
  status: RequirementStatus;
  closeReason?: 'fulfilled' | 'cancelled';
  quoteCount: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

export interface RequirementMatchProps {
  id: string;
  requirementId: string;
  tenantId: string;
  score: number;
  notifiedAt?: string;
  createdAt: string;
}
