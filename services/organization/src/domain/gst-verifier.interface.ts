import type { KybVerifiedData } from './kyb-verification.js';

export interface GstVerificationResult {
  isValid: boolean;
  error?: string;
  data?: KybVerifiedData;
}

export interface GstVerifier {
  verifyGstin(gstin: string, legalName?: string): Promise<GstVerificationResult>;
}
