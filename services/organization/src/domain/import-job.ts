import type { ImportPreviewRow, ImportRowError, ImportPlanCapacity } from '@onebridge/api-contracts';

export type ImportJobStatus = 'preview' | 'pending' | 'processing' | 'completed' | 'failed';

export interface ImportJobDoc {
  id: string;
  tenantId: string;
  status: ImportJobStatus;
  filename: string;
  fileHash?: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  warningRows: number;
  columnsFound: string[];
  missingColumns: string[];
  previewRows: ImportPreviewRow[];
  planCapacity: ImportPlanCapacity;
  branchId?: string;
  sendInvites?: boolean;
  processedRows?: number;
  successfulRows?: number;
  failedRows?: number;
  executionErrors?: ImportRowError[];
  confirmedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
