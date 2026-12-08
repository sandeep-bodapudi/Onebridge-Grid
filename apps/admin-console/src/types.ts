import type { PlatformRole } from '@onebridge/shared';

export interface OpsSession {
  personId: string;
  name?: string;
  email?: string;
  platformRoles: PlatformRole[];
  mfaVerified: boolean;
}

export interface TenantSummary {
  id: string;
  businessId: string;
  name: string;
  slug: string;
  status: 'active' | 'suspended' | 'pending';
  plan: 'Starter' | 'Business' | 'Enterprise';
  kybStatus: 'not_started' | 'pending' | 'verified' | 'rejected';
  seatsCount: number;
  cardsCount: number;
  createdAt: string;
}

export interface OpsAuditEntry {
  id: string;
  personId: string;
  role: PlatformRole;
  targetTenantId?: string;
  targetType: string;
  targetId?: string;
  action: string;
  reason?: string;
  timestamp: string;
}

export interface SupportRequestItem {
  id: string;
  tenantId: string;
  reason: string;
  status: 'pending' | 'approved' | 'declined' | 'used';
  createdAt: string;
  session?: { id: string; expiresAt: string; active: boolean };
}
