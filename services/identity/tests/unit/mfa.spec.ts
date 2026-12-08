import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MfaService } from '../../src/application/mfa.service';

describe('MFA Service (AC-8)', () => {
  let mfaService: MfaService;

  beforeEach(() => {
    mfaService = new MfaService();
  });

  describe('AC-8: TOTP setup and verification', () => {
    it('should generate a valid secret and OTP Auth URI for authenticator setup', () => {
      const setup = mfaService.generateSetup('+919876543210');
      expect(setup.secret).toBeDefined();
      expect(setup.secret.length).toBeGreaterThanOrEqual(16);
      expect(setup.qrUri).toContain('otpauth://totp/OneBridge:');
    });

    it('should verify a valid current TOTP code', () => {
      const setup = mfaService.generateSetup('+919876543210');
      const validCode = mfaService.generateCurrentCode(setup.secret);
      expect(validCode).toHaveLength(6);

      const isValid = mfaService.verifyTotp(setup.secret, validCode);
      expect(isValid).toBe(true);
    });

    it('has no fixed codes, even with the development one-time-code switch on', () => {
      vi.stubEnv('ENABLE_FAKE_OTP', 'true');
      const secret = 'JBSWY3DPEHPK3PXP';
      const now = Math.floor(Date.now() / 1000 / 30);
      const real = [now - 1, now, now + 1].map((counter) => mfaService.generateCodeForCounter(secret, counter));
      for (const code of ['123456', '000000']) {
        if (!real.includes(code)) expect(mfaService.verifyTotp(secret, code)).toBe(false);
      }
      vi.unstubAllEnvs();
    });

    it('should reject invalid TOTP code', () => {
      const setup = mfaService.generateSetup('+919876543210');
      const isValid = mfaService.verifyTotp(setup.secret, '000000');
      expect(isValid).toBe(false);
    });
  });

  describe('AC-8: Mandatory MFA enforcement by role and plan', () => {
    it('should NOT require MFA for regular User on Starter plan', () => {
      const required = mfaService.isMfaMandatory({ role: 'Member', plan: 'Starter' });
      expect(required).toBe(false);
    });

    it('should NOT require MFA for Owner on Starter plan', () => {
      const required = mfaService.isMfaMandatory({ role: 'Owner', plan: 'Starter' });
      expect(required).toBe(false);
    });

    it('should require mandatory MFA for Owner on Business plan', () => {
      const required = mfaService.isMfaMandatory({ role: 'Owner', plan: 'Business' });
      expect(required).toBe(true);
    });

    it('should require mandatory MFA for Admin on Business plan', () => {
      const required = mfaService.isMfaMandatory({ role: 'Admin', plan: 'Business' });
      expect(required).toBe(true);
    });

    it('should require mandatory MFA for Owner on Enterprise plan', () => {
      const required = mfaService.isMfaMandatory({ role: 'Owner', plan: 'Enterprise' });
      expect(required).toBe(true);
    });
  });
});
