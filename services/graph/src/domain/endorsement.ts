export type EndorsementStatus = 'pending' | 'approved' | 'withdrawn';
export type EndorsementVisibility = 'public' | 'hidden';

export interface EndorsementProps {
  id: string;
  relationshipId: string;
  authorTenantId: string;
  subjectTenantId: string;
  authorCompanyName: string;
  authorLogoUrl?: string;
  authorOwnerName?: string;
  text: string;
  status: EndorsementStatus;
  visibility: EndorsementVisibility;
  createdAt: string;
  updatedAt: string;
}
