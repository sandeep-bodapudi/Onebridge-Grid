/** Staff ask to view a company's account; an owner or admin of it approves or declines. */
export interface SupportRequest {
  id: string;
  tenantId: string;
  reason: string;
  requestedBy: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'declined' | 'used';
  /** The owner or admin who allowed it. Support sees what this person sees. */
  approvedBy?: string;
  approvedAt?: string;
  sessionId?: string;
}

export interface ImpersonationSession {
  id: string;
  adminPersonId: string;
  targetPersonId: string;
  tenantId: string;
  reason: string;
  /** The SupportRequest that gives the consent. */
  consentTicket: string;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
}
