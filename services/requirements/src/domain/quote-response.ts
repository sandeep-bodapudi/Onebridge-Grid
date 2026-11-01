export type QuoteStatus = 'submitted' | 'shortlisted' | 'declined';

export interface QuoteResponseProps {
  id: string;
  requirementId: string;
  supplierTenantId: string;
  supplierCompanyName: string;
  supplierLogoUrl?: string;
  isSupplierVerified: boolean;
  confirmedRelationshipsCount: number;
  conversationId: string;
  pricePaise: number;
  availability: string;
  leadTimeDays: number;
  note: string;
  status: QuoteStatus;
  submittedAt: string;
  updatedAt: string;
}
