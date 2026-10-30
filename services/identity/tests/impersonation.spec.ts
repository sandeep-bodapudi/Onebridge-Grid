import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { connectMongo, MongoConnectionHandle, disconnectMongo } from '@onebridge/shared';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoImpersonationRepository } from '../src/infrastructure/repositories/mongo-impersonation.repository.js';
import { MongoFeatureFlagRepository } from '../src/infrastructure/repositories/mongo-feature-flag.repository.js';
import { ImpersonationService, ImpersonationError } from '../src/application/impersonation.service.js';
import { FeatureFlagService } from '../src/application/feature-flag.service.js';

describe('F25 Consented Impersonation & Runtime Feature Flags', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let impersonationRepo: MongoImpersonationRepository;
  let flagRepo: MongoFeatureFlagRepository;
  let impersonationService: ImpersonationService;
  let flagService: FeatureFlagService;

  const jwtSecret = 'test-jwt-secret-at-least-32-chars-long-123456';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_identity_ops');

    impersonationRepo = new MongoImpersonationRepository(handle);
    flagRepo = new MongoFeatureFlagRepository(handle);

    impersonationService = new ImpersonationService(impersonationRepo, jwtSecret);
    flagService = new FeatureFlagService(flagRepo);
  }, 120000);

  afterAll(async () => {
    await disconnectMongo();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('impersonation_sessions').deleteMany({});
    await handle._getInternalDb().collection('feature_flags').deleteMany({});
  });

  describe('Consented Impersonation', () => {
    it('rejects impersonation request without explicit reason or consent ticket', async () => {
      await expect(
        impersonationService.startSession({
          adminPersonId: 'admin-1',
          targetPersonId: 'user-100',
          tenantId: 'tenant-100',
          reason: '',
          consentTicket: 'TICKET-99',
        })
      ).rejects.toThrow(ImpersonationError);

      await expect(
        impersonationService.startSession({
          adminPersonId: 'admin-1',
          targetPersonId: 'user-100',
          tenantId: 'tenant-100',
          reason: 'Diagnosing invite failure',
          consentTicket: '',
        })
      ).rejects.toThrow(ImpersonationError);
    });

    it('initiates 30-minute timeboxed session and returns dual-context token', async () => {
      const result = await impersonationService.startSession({
        adminPersonId: 'admin-ops',
        targetPersonId: 'user-emp-5',
        tenantId: 'tenant-acme',
        reason: 'Customer requested help setting up digital card',
        consentTicket: 'ZEN-48291',
      });

      expect(result.session.id).toBeDefined();
      expect(result.session.adminPersonId).toBe('admin-ops');
      expect(result.session.targetPersonId).toBe('user-emp-5');
      expect(result.session.tenantId).toBe('tenant-acme');
      expect(result.expiresInSeconds).toBe(1800); // 30 minutes

      // Parse JWT payload without verification
      const parts = result.accessToken.split('.');
      expect(parts.length).toBe(3);
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
      expect(payload.sub).toBe('user-emp-5');
      expect(payload.impersonatedBy).toBe('admin-ops');
      expect(payload.impersonationSessionId).toBe(result.session.id);
      expect(payload.tenantId).toBe('tenant-acme');

      // Validate session is active
      const validated = await impersonationService.validateSession(result.session.id);
      expect(validated.id).toBe(result.session.id);
    });

    it('terminates impersonation session on demand', async () => {
      const { session } = await impersonationService.startSession({
        adminPersonId: 'admin-ops',
        targetPersonId: 'user-emp-5',
        tenantId: 'tenant-acme',
        reason: 'Investigate access issue',
        consentTicket: 'ZEN-11223',
      });

      await impersonationService.terminateSession(session.id);

      await expect(impersonationService.validateSession(session.id)).rejects.toThrow(
        'This impersonation session has been terminated'
      );
    });

    it('rejects expired session after 30 minutes', async () => {
      const { session } = await impersonationService.startSession({
        adminPersonId: 'admin-ops',
        targetPersonId: 'user-emp-5',
        tenantId: 'tenant-acme',
        reason: 'Investigate access issue',
        consentTicket: 'ZEN-11223',
      });

      // Fast forward time past 30 minutes
      const past30Mins = new Date(Date.now() + 31 * 60 * 1000);
      vi.setSystemTime(past30Mins);

      await expect(impersonationService.validateSession(session.id)).rejects.toThrow(
        'The 30-minute impersonation timebox has expired'
      );

      vi.useRealTimers();
    });
  });

  describe('Runtime Feature Flags', () => {
    it('evaluates boolean toggle flag', async () => {
      await flagService.setFlag(
        {
          key: 'payment_after_first_card',
          description: 'Allows onboarding before mandatory payment',
          enabled: true,
        },
        'ops-super-admin'
      );

      const isEnabled = await flagService.evaluate('payment_after_first_card');
      expect(isEnabled).toBe(true);

      const nonExistent = await flagService.evaluate('unknown_flag');
      expect(nonExistent).toBe(false);
    });

    it('evaluates tenant targeting allowlist', async () => {
      await flagService.setFlag(
        {
          key: 'nfc_metal_laser_engraving',
          description: 'Enables custom metal engraving designs',
          enabled: true,
          allowedTenants: ['tenant-vip-1', 'tenant-vip-2'],
        },
        'ops-super-admin'
      );

      expect(await flagService.evaluate('nfc_metal_laser_engraving', 'tenant-vip-1')).toBe(true);
      expect(await flagService.evaluate('nfc_metal_laser_engraving', 'tenant-regular')).toBe(false);
      expect(await flagService.evaluate('nfc_metal_laser_engraving')).toBe(false);
    });
  });
});
