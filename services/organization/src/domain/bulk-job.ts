import type {
  BulkSeatActionType,
  BulkSeatActionResultItem,
} from '@onebridge/api-contracts';

export interface BulkJobDoc {
  id: string;
  tenantId: string;
  actorPersonId: string;
  action: BulkSeatActionType;
  payload?: Record<string, unknown>;
  totalRequested: number;
  succeededCount: number;
  failedCount: number;
  results: BulkSeatActionResultItem[];
  createdAt: Date;
}
