export type RelationshipType = 'supplier_of' | 'client_of' | 'distributor_of' | 'partner' | 'contractor_for';

export type RelationshipStatus = 'proposed' | 'confirmed' | 'declined' | 'ended';

export type RelationshipVisibility = 'public' | 'private';

export interface RelationshipProps {
  id: string;
  fromTenantId: string;
  toTenantId: string;
  fromCompanyName: string;
  toCompanyName: string;
  fromSlug?: string;
  toSlug?: string;
  fromLogoUrl?: string;
  toLogoUrl?: string;
  type: RelationshipType;
  reverseType: string;
  sinceYear?: number;
  productsOrServices?: string;
  city?: string;
  status: RelationshipStatus;
  visibility: RelationshipVisibility;
  isVerified: boolean;
  isRelatedCompany: boolean;
  proposedBy: string;
  confirmedBy?: string;
  confirmedAt?: string;
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export const REVERSE_RELATIONSHIP_MAP: Record<RelationshipType, string> = {
  supplier_of: 'client_of',
  client_of: 'supplier_of',
  distributor_of: 'distributor_for',
  partner: 'partner',
  contractor_for: 'contractor_client',
};

export function computeReverseType(type: RelationshipType): string {
  return REVERSE_RELATIONSHIP_MAP[type] || 'partner';
}
