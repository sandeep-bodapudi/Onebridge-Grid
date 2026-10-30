import type { CustomFieldType } from '@onebridge/api-contracts';

export interface CustomFieldDoc {
  id: string;
  tenantId: string;
  key: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  description?: string;
  visibility?: 'public' | 'internal';
  options?: string[];
  createdAt: Date;
  updatedAt: Date;
}
