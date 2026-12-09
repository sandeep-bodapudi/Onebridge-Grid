import type { HandoverAnalyticsSummary, OffboardVisitorAction } from '@onebridge/api-contracts';

export interface HandoverSummaryDoc {
  id: string;
  tenantId: string;
  seatId: string;
  offboardedPersonId?: string;
  offboardedPersonName?: string;
  offboardedAt: string;
  visitorAction: OffboardVisitorAction;
  redirectDestination?: string;
  leadsRetainedCount: number;
  openFollowUpsCount?: number;
  leadsTransferredToSeatId?: string;
  analyticsSummary: HandoverAnalyticsSummary;
  activeSessionsRevoked: number;
  generatedInMs: number;
  offboardedBy: string;
  createdAt: Date;
  updatedAt: Date;
}
