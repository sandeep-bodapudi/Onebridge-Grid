import type { NfcDesignFamily, NfcMaterial } from '@onebridge/api-contracts';

export interface NfcProofDoc {
  id: string;
  tenantId: string;
  seatId: string;
  cardId: string;
  family: NfcDesignFamily;
  material: NfcMaterial;
  frontSvg: string;
  backSvg: string;
  proofHash: string;
  approvedAt?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}
