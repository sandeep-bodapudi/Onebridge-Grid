import type { ReportTarget, ModerationActionType } from '@onebridge/api-contracts';

export interface ModerationActionDoc {
  id: string;
  reviewerPersonId: string;
  reportId?: string;
  targetType: ReportTarget;
  targetId: string;
  tenantId?: string;
  actionType: ModerationActionType;
  reason: string;
  notes?: string;
  expiresAt?: string;
  createdAt: string;
}
