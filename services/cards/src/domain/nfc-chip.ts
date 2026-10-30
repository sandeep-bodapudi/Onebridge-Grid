import type { NfcChipStatus } from '@onebridge/api-contracts';

export interface NfcChipDoc {
  uid: string; // e.g. '04A1B2C3D4E5F6'
  tenantId: string;
  seatId: string;
  cardId: string;
  status: NfcChipStatus; // 'unactivated' | 'active' | 'disabled'
  targetUrl?: string;
  activatedAt?: string;
  disabledAt?: string;
  disabledReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChipDestinationResolution {
  status: NfcChipStatus;
  redirectUrl: string;
}
