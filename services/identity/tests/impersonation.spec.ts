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
    await handle._getInternalDb().collection('support_requests').deleteMany({});
    await handle._getInternalDb().collection('feature_flags').deleteMany({});
  });

  describe('Consented Impersonation', () => {
    /** Staff ask, the company's owner allows. */
    async function approvedRequest(tenantId = 'tenant-acme', owner = 'owner-1') {
      const request = await impersonationService.requestAccess('admin-ops', { tenantId, reason: 'Card will not publish' });
      await impersonationService.approve(tenantId, request.id, owner);
      return request;
    }

    it('rejects a request without a company or a reason', async () => {
      await expect(impersonationService.requestAccess('admin-ops', { tenantId: 'tenant-acme', reason: ' ' })).rejects.toThrow(ImpersonationError);
      await expect(impersonationService.requestAccess('admin-ops', { reason: 'help' })).rejects.toThrow(ImpersonationError);
    });

    it('refuses to start on free text, an unanswered request or a declined one', async () => {
      await expect(impersonationService.startSession('admin-ops', { consentTicket: 'ZEN-48291' })).rejects.toMatchObject({ statusCode: 403 });
      const request = await impersonationService.requestAccess('admin-ops', { tenantId: 'tenant-acme', reason: 'help' });
      await expect(impersonationService.startSession('admin-ops', { consentTicket: request.id })).rejects.toMatchObject({ statusCode: 403 });
      await impersonationService.withdraw('tenant-acme', request.id, 'owner-1');
      await expect(impersonationService.startSession('admin-ops', { consentTicket: request.id })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('lets only the company concerned answer', async () => {
      const request = await impersonationService.requestAccess('admin-ops', { tenantId: 'tenant-acme', reason: 'help' });
      await expect(impersonationService.approve('tenant-other', request.id, 'owner-9')).rejects.toMatchObject({ statusCode: 404 });
    });

    it('starts a 30-minute session as the person who approved, once per approval', async () => {
      const request = await approvedRequest();
      const result = await impersonationService.startSession('admin-ops', { consentTicket: request.id });

      expect(result.session.adminPersonId).toBe('admin-ops');
      expect(result.session.targetPersonId).toBe('owner-1');
      expect(result.session.tenantId).toBe('tenant-acme');
      expect(result.expiresInSeconds).toBe(1800);

      const payload = JSON.parse(Buffer.from(result.accessToken.split('.')[1], 'base64').toString('utf8'));
      expect(payload.type).toBe('access');
      expect(payload.sub).toBe('owner-1');
      expect(payload.impersonatedBy).toBe('admin-ops');
      expect(payload.impersonationSessionId).toBe(result.session.id);
      expect(payload.tenantId).toBe('tenant-acme');
      expect(payload.platformRoles).toBeUndefined();

      expect((await impersonationService.validateSession(result.session.id)).id).toBe(result.session.id);
      await expect(impersonationService.startSession('admin-ops', { consentTicket: request.id })).rejects.toMatchObject({ statusCode: 403 });
    });

    it('refuses an approval older than a day', async () => {
      const request = await approvedRequest();
      vi.setSystemTime(new Date(Date.now() + 25 * 3600_000));
      await expect(impersonationService.startSession('admin-ops', { consentTicket: request.id })).rejects.toMatchObject({ statusCode: 403 });
      vi.useRealTimers();
    });

    it('ends at once when staff or the company stop it', async () => {
      const request = await approvedRequest();
      const { session } = await impersonationService.startSession('admin-ops', { consentTicket: request.id });
      expect(await impersonationService.isActive(session.id)).toBe(true);

      await impersonationService.withdraw('tenant-acme', request.id, 'owner-1');

      expect(await impersonationService.isActive(session.id)).toBe(false);
      await expect(impersonationService.validateSession(session.id)).rejects.toThrow('This support session has been ended');
    });

    it('rejects an expired session after 30 minutes', async () => {
      const request = await approvedRequest();
      const { session } = await impersonationService.startSession('admin-ops', { consentTicket: request.id });
      vi.setSystemTime(new Date(Date.now() + 31 * 60 * 1000));

      await expect(impersonationService.validateSession(session.id)).rejects.toThrow('The 30-minute support session has expired');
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
