export interface ImpersonationSession {
  id: string;
  adminPersonId: string;
  targetPersonId: string;
  tenantId: string;
  reason: string;
  consentTicket: string;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
}

export interface CreateImpersonationInput {
  adminPersonId: string;
  targetPersonId: string;
  tenantId: string;
  reason: string;
  consentTicket: string;
}
