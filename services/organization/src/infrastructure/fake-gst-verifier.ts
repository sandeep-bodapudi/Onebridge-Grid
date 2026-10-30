import { validateGstin } from '../domain/gstin-validator.js';
import type { GstVerifier, GstVerificationResult } from '../domain/gst-verifier.interface.js';

const STATE_CODE_MAP: Record<string, string> = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '19': 'West Bengal',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
};

export class FakeGstVerifier implements GstVerifier {
  private failedGstins = new Set<string>();

  public setSimulatedFailure(gstin: string): void {
    this.failedGstins.add(gstin.trim().toUpperCase());
  }

  public clearSimulatedFailures(): void {
    this.failedGstins.clear();
  }

  async verifyGstin(gstin: string, legalName?: string): Promise<GstVerificationResult> {
    const cleanGstin = gstin.trim().toUpperCase();

    if (this.failedGstins.has(cleanGstin)) {
      return {
        isValid: false,
        error: 'GSTIN verification failed: Taxpayer record marked as cancelled or invalid at GST portal.',
      };
    }

    const formatCheck = validateGstin(cleanGstin);
    if (!formatCheck.isValid) {
      return {
        isValid: false,
        error: formatCheck.reason || 'Invalid GSTIN format',
      };
    }

    const stateCode = cleanGstin.substring(0, 2);
    const stateName = STATE_CODE_MAP[stateCode] || 'Other Territory';

    return {
      isValid: true,
      data: {
        gstin: cleanGstin,
        legalName: legalName || 'Acme Technologies Private Limited',
        tradeName: legalName ? legalName.split(' ')[0] : 'Acme',
        status: 'Active',
        taxpayerType: 'Regular',
        state: stateName,
        verifiedAt: new Date().toISOString(),
      },
    };
  }
}
