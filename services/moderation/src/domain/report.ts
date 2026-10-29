import type { ReportTarget } from '@onebridge/api-contracts';

export type ReportReason =
  | 'scam'
  | 'fraud'
  | 'harassment'
  | 'impersonation'
  | 'spam'
  | 'inappropriate'
  | 'other';

export type ReportStatus = 'open' | 'under_review' | 'actioned' | 'dismissed';
export type ReportPriority = 'high' | 'normal';

export interface ReportDoc {
  id: string;
  reporterPersonId?: string;
  reporterIp?: string;
  targetType: ReportTarget;
  targetId: string;
  tenantId?: string;
  reason: ReportReason;
  details?: string;
  priority: ReportPriority;
  priorityScore: number;
  status: ReportStatus;
  assignedReviewerId?: string;
  createdAt: string;
  updatedAt: string;
}

export function determinePriority(reason: ReportReason): ReportPriority {
  switch (reason) {
    case 'scam':
    case 'fraud':
    case 'harassment':
    case 'impersonation':
      return 'high';
    default:
      return 'normal';
  }
}

export function getPriorityScore(priority: ReportPriority): number {
  return priority === 'high' ? 100 : 10;
}
