import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { InMemoryEventBus, TenantContext, connectMongo, MongoConnectionHandle, disconnectMongo } from '@onebridge/shared';
import { MongoKybVerificationRepository } from '../src/infrastructure/mongo-kyb-verification.repository.js';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository.js';
import { FakeGstVerifier } from '../src/infrastructure/fake-gst-verifier.js';
import { KybService, KybError } from '../src/application/kyb.service.js';
import type { SubmitKybInput } from '../src/domain/kyb-verification.js';

describe('F25 KYB Verification Queue & Fake GSTIN Verifier', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let kybRepo: MongoKybVerificationRepository;
  let orgRepo: MongoOrganizationRepository;
  let gstVerifier: FakeGstVerifier;
  let eventBus: InMemoryEventBus;
  let kybService: KybService;

  const tenantId = 'tenant-org-100';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_org_kyb');

    kybRepo = new MongoKybVerificationRepository(handle);
    orgRepo = new MongoOrganizationRepository(handle);
    gstVerifier = new FakeGstVerifier();
    eventBus = new InMemoryEventBus();

    kybService = new KybService(kybRepo, orgRepo, gstVerifier, eventBus);
  }, 120000);

  afterAll(async () => {
    await disconnectMongo();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('kyb_verifications').deleteMany({});
    await handle._getInternalDb().collection('organizations').deleteMany({});

    // Seed organization
    await TenantContext.run(tenantId, async () => {
      await orgRepo.save({
        id: tenantId,
        tenantId,
        businessId: 'IN-KA-2026-ACME1',
        name: 'Acme Technologies',
        slug: 'acme-tech',
        previousSlugs: [],
        industry: 'Software',
        size: '11-50',
        city: 'Bengaluru',
        plan: 'business',
        verifiedBadge: false,
        onboardingStartedAt: new Date().toISOString(),
        aggregateVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });
  });

  const validKybInput: SubmitKybInput = {
    legalBusinessName: 'Acme Technologies Private Limited',
    tradeName: 'Acme Tech',
    pan: 'ABCDE1234F',
    gstin: '29ABCDE1234F1Z5',
    registeredAddress: {
      line1: '123 Koramangala 4th Block',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560034',
    },
  };

  it('rejects invalid GSTIN format on submission', async () => {
    await expect(
      kybService.submitKyb(tenantId, {
        ...validKybInput,
        gstin: 'INVALID_GSTIN_123',
      })
    ).rejects.toThrow(KybError);
  });

  it('rejects invalid PAN format on submission', async () => {
    await expect(
      kybService.submitKyb(tenantId, {
        ...validKybInput,
        pan: 'NOT_A_PAN',
      })
    ).rejects.toThrow(KybError);
  });

  it('submits KYB verification successfully in pending status', async () => {
    const kyb = await kybService.submitKyb(tenantId, validKybInput);

    expect(kyb.id).toBeDefined();
    expect(kyb.tenantId).toBe(tenantId);
    expect(kyb.status).toBe('pending');
    expect(kyb.legalBusinessName).toBe(validKybInput.legalBusinessName);
    expect(kyb.gstin).toBe('29ABCDE1234F1Z5');
    expect(kyb.pan).toBe('ABCDE1234F');
    expect(kyb.submittedAt).toBeDefined();
  });

  it('lists pending records in ops queue in FIFO order', async () => {
    await kybService.submitKyb('tenant-org-1', {
      ...validKybInput,
      legalBusinessName: 'First Org Ltd',
    });

    await kybService.submitKyb('tenant-org-2', {
      ...validKybInput,
      legalBusinessName: 'Second Org Ltd',
    });

    const queue = await kybService.listQueue('pending');
    expect(queue.total).toBe(2);
    expect(queue.items[0].legalBusinessName).toBe('First Org Ltd');
    expect(queue.items[1].legalBusinessName).toBe('Second Org Ltd');
  });

  it('rejects verification with required reason and emits domain event', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('kyb.status_changed', async (e) => publishedEvents.push(e));

    const submitted = await kybService.submitKyb(tenantId, validKybInput);

    // Try without reason
    await expect(
      kybService.decideKyb(submitted.id, {
        decision: 'rejected',
        decidedBy: 'ops-admin-1',
      })
    ).rejects.toThrow('A reason must be provided when rejecting a KYB verification');

    // Reject with reason
    const decided = await kybService.decideKyb(submitted.id, {
      decision: 'rejected',
      decidedBy: 'ops-admin-1',
      rejectionReason: 'GSTIN name does not match registered certificate name',
    });

    expect(decided.status).toBe('rejected');
    expect(decided.rejectionReason).toBe('GSTIN name does not match registered certificate name');
    expect(decided.decidedBy).toBe('ops-admin-1');

    // Verify domain event
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('kyb.status_changed');
    expect(publishedEvents[0].payload.status).toBe('rejected');
    expect(publishedEvents[0].payload.rejectionReason).toBe('GSTIN name does not match registered certificate name');

    // Organization badge remains false
    const org = await TenantContext.run(tenantId, async () => orgRepo.findById(tenantId));
    expect(org?.verifiedBadge).toBe(false);
  });

  it('approves verification, verifies GSTIN data, updates org verifiedBadge, and emits domain event', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('kyb.status_changed', async (e) => publishedEvents.push(e));

    const submitted = await kybService.submitKyb(tenantId, validKybInput);

    const approved = await kybService.decideKyb(submitted.id, {
      decision: 'verified',
      decidedBy: 'ops-admin-2',
    });

    expect(approved.status).toBe('verified');
    expect(approved.decidedBy).toBe('ops-admin-2');
    expect(approved.decidedAt).toBeDefined();
    expect(approved.verifiedData).toBeDefined();
    expect(approved.verifiedData?.gstin).toBe('29ABCDE1234F1Z5');
    expect(approved.verifiedData?.state).toBe('Karnataka');
    expect(approved.verifiedData?.status).toBe('Active');

    // Verify domain event
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('kyb.status_changed');
    expect(publishedEvents[0].payload.status).toBe('verified');
    expect(publishedEvents[0].payload.gstin).toBe('29ABCDE1234F1Z5');

    // Verify Organization verifiedBadge is updated to true
    const org = await TenantContext.run(tenantId, async () => orgRepo.findById(tenantId));
    expect(org?.verifiedBadge).toBe(true);
    expect(org?.gstin).toBe('29ABCDE1234F1Z5');
  });

  it('fails approval if GST portal verification returns failure', async () => {
    gstVerifier.setSimulatedFailure('29ABCDE1234F1Z5');

    const submitted = await kybService.submitKyb(tenantId, validKybInput);

    await expect(
      kybService.decideKyb(submitted.id, {
        decision: 'verified',
        decidedBy: 'ops-admin-3',
      })
    ).rejects.toThrow(KybError);
  });
});
