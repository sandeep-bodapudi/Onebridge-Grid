import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus, TenantContext } from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { OrganizationEnvConfig } from '../src/config/env.js';
import { IdentityInternalClient } from '../src/infrastructure/identity-internal.client.js';
import { FakeCardsOffboardingClient } from '../src/infrastructure/cards-offboarding.client.js';
import { MongoSeatRepository } from '../src/infrastructure/mongo-seat.repository.js';
import { MongoOrganizationRepository } from '../src/infrastructure/mongo-organization.repository.js';
import { MongoHandoverSummaryRepository } from '../src/infrastructure/mongo-handover-summary.repository.js';
import type { HandoverSummaryResponse, PersonalCardExportResponse } from '@onebridge/api-contracts';

describe('F16 Employee Offboarding & Handover Summary (Organization Service)', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;
  let app: INestApplication;
  let eventBus: InMemoryEventBus;
  let mockIdentityClient: IdentityInternalClient;
  let fakeCardsClient: FakeCardsOffboardingClient;

  let seatRepo: MongoSeatRepository;
  let orgRepo: MongoOrganizationRepository;
  let handoverRepo: MongoHandoverSummaryRepository;

  const TENANT_A = 'TENANT-OFFBOARD-A';
  const TENANT_B = 'TENANT-OFFBOARD-B';
  const SEAT_ALICE = 'SEAT-ALICE-01';
  const SEAT_BOB = 'SEAT-BOB-02';
  const PERSON_ALICE = 'PERSON-ALICE-01';
  const PERSON_BOB = 'PERSON-BOB-02';
  const ADMIN_PERSON = 'PERSON-ADMIN-00';

  const testConfig: OrganizationEnvConfig = {
    nodeEnv: 'test',
    port: 4009,
    appUrl: 'http://localhost:3000',
    mongoUri: '',
    identityApiUrl: 'http://localhost:4001',
    internalServiceKey: 'test-service-key-32chars-minimum-123',
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    testConfig.mongoUri = mongod.getUri();
    connectionHandle = await connectMongo(mongod.getUri());

    eventBus = new InMemoryEventBus();

    mockIdentityClient = {
      createMembership: vi.fn().mockResolvedValue({ id: 'mem_1', role: 'employee' }),
      getPersonContacts: vi.fn().mockResolvedValue({ phone: '+919876543210', email: 'alice@acme.com' }),
      revokeMembership: vi.fn().mockResolvedValue({ revoked: true, revokedSessionsCount: 2 }),
    };

    fakeCardsClient = new FakeCardsOffboardingClient();
    fakeCardsClient.stats = {
      leadCount: 5,
      openFollowUpCount: 2,
      viewsCount: 42,
      savesCount: 12,
      sharesCount: 3,
    };

    app = await createApp({
      envConfig: testConfig,
      connectionHandle,
      identityClient: mockIdentityClient,
      cardsOffboardingClient: fakeCardsClient,
      eventBus,
    });
    await app.init();

    seatRepo = app.get(MongoSeatRepository);
    orgRepo = app.get(MongoOrganizationRepository);
    handoverRepo = app.get(MongoHandoverSummaryRepository);
  }, 120000);

  afterAll(async () => {
    if (app) await app.close();
    if (connectionHandle) await connectionHandle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    const db = connectionHandle._getInternalDb();
    await db.collection('organizations').deleteMany({});
    await db.collection('seats').deleteMany({});
    await db.collection('handover_summaries').deleteMany({});
    await db.collection('audit_logs').deleteMany({});
    eventBus.published = [];
    fakeCardsClient.repointed = [];
    fakeCardsClient.handedOver = [];
    vi.clearAllMocks();

    // Seed Organization
    await TenantContext.run(TENANT_A, async () => {
      await orgRepo.save({
        id: TENANT_A,
        businessId: 'OB-ACME-01',
        name: 'Acme Technologies Pvt Ltd',
        slug: 'acme',
        industry: 'IT',
        size: '11-50',
        city: 'Bengaluru',
        plan: 'business',
        verifiedBadge: true,
        onboardingStartedAt: new Date().toISOString(),
        aggregateVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Seed Alice (to be offboarded)
      await seatRepo.save({
        id: SEAT_ALICE,
        tenantId: TENANT_A,
        title: 'Lead Software Architect',
        personId: PERSON_ALICE,
        status: 'active',
        isReadOnly: false,
        cardBinding: {
          cardId: SEAT_ALICE,
          cardUrl: 'http://localhost:3001/c/acme/alice',
          qrCodeUrl: 'https://obg.in/alice-qr',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // Seed Bob (successor)
      await seatRepo.save({
        id: SEAT_BOB,
        tenantId: TENANT_A,
        title: 'Senior Software Architect',
        personId: PERSON_BOB,
        status: 'active',
        isReadOnly: false,
        cardBinding: {
          cardId: SEAT_BOB,
          cardUrl: 'http://localhost:3001/c/acme/bob',
          qrCodeUrl: 'https://obg.in/bob-qr',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });
  });

  it('rejects offboard request from non-admin role (403)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'employee')
      .set('x-user-id', PERSON_ALICE)
      .send({
        visitorAction: 'redirect_company',
      });

    expect(res.status).toBe(403);
  });

  it('rejects cross-tenant offboarding attempt (403)', async () => {
    const res = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_B)
      .set('x-user-role', 'owner')
      .send({
        visitorAction: 'redirect_company',
      });

    expect(res.status).toBe(403);
  });

  it('rejects invalid visitorAction or missing successor (400)', async () => {
    // Missing successorSeatId when redirect_successor
    const res1 = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .send({
        visitorAction: 'redirect_successor',
      });
    expect(res1.status).toBe(400);

    // Self-referential successor
    const res2 = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .send({
        visitorAction: 'redirect_successor',
        successorSeatId: SEAT_ALICE,
      });
    expect(res2.status).toBe(400);
  });

  it('orchestrates complete offboarding: revokes tokens, transfers leads, repoints card, and records summary', async () => {
    const res = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .set('x-user-id', ADMIN_PERSON)
      .send({
        visitorAction: 'redirect_successor',
        successorSeatId: SEAT_BOB,
        redirectUrl: 'http://localhost:3001/c/acme/bob',
      });

    expect(res.status).toBe(200);
    const summary: HandoverSummaryResponse = res.body;

    expect(summary.seatId).toBe(SEAT_ALICE);
    expect(summary.offboardedPersonId).toBe(PERSON_ALICE);
    expect(summary.visitorAction).toBe('redirect_successor');
    expect(summary.leadsRetainedCount).toBe(5);
    expect(summary.openFollowUpsCount).toBe(2);
    expect(summary.leadsTransferredToSeatId).toBe(SEAT_BOB);
    expect(summary.activeSessionsRevoked).toBe(2);
    expect(summary.analyticsSummary).toEqual({
      totalCardViews: 42,
      totalSaves: 12,
      totalShares: 3,
    });

    // 1. Verify Identity revocation was called (< 1 minute SLA)
    expect(mockIdentityClient.revokeMembership).toHaveBeenCalledWith(PERSON_ALICE, TENANT_A);

    // 2. Verify Cards short link was re-pointed (< 60s SLA)
    expect(fakeCardsClient.repointed).toHaveLength(1);
    expect(fakeCardsClient.repointed[0]).toMatchObject({
      tenantId: TENANT_A,
      cardId: SEAT_ALICE,
      visitorAction: 'redirect_successor',
    });

    // 3. Verify Cards lead handover was invoked (company retention)
    expect(fakeCardsClient.handedOver).toHaveLength(1);
    expect(fakeCardsClient.handedOver[0]).toMatchObject({
      tenantId: TENANT_A,
      cardId: SEAT_ALICE,
      transferToSeatId: SEAT_BOB,
    });

    // 4. Verify Seat is offboarded in MongoDB
    const seatInDb = await TenantContext.run(TENANT_A, () => seatRepo.findById(SEAT_ALICE));
    expect(seatInDb?.status).toBe('offboarded');
    expect(seatInDb?.cardBinding).toBeDefined(); // bindings strictly preserved

    // 5. Verify HandoverSummaryDoc is persisted
    const docInDb = await TenantContext.run(TENANT_A, () => handoverRepo.findBySeatId(SEAT_ALICE));
    expect(docInDb).not.toBeNull();
    expect(docInDb?.leadsRetainedCount).toBe(5);

    // 6. Verify seat.offboarded event was emitted
    const offboardedEvent = eventBus.published.find((e) => e.type === 'seat.offboarded');
    expect(offboardedEvent).toBeDefined();
    expect(offboardedEvent?.payload).toMatchObject({
      orgId: TENANT_A,
      seatId: SEAT_ALICE,
      personId: PERSON_ALICE,
      visitorOption: 'redirect_successor',
      successorSeatId: SEAT_BOB,
    });
  });

  it('enforces privacy: departing employee gets 403 on handover summary, owner gets 200 within SLA', async () => {
    // First offboard Alice
    await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .send({
        visitorAction: 'deactivated_message',
        customMessage: 'Alice has left Acme Technologies',
      });

    // Alice attempts to view company handover summary
    const forbiddenRes = await request(app.getHttpServer())
      .get(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}/handover-summary`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'admin') // even if claiming elevated role or departed person ID
      .set('x-user-id', PERSON_ALICE);

    expect(forbiddenRes.status).toBe(403);

    // Organization Admin views handover summary
    const start = Date.now();
    const adminRes = await request(app.getHttpServer())
      .get(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}/handover-summary`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'admin')
      .set('x-user-id', ADMIN_PERSON);

    const elapsed = Date.now() - start;
    expect(adminRes.status).toBe(200);
    expect(elapsed).toBeLessThan(5000); // Delivered in < 5 seconds SLA
    expect(adminRes.body.leadsRetainedCount).toBe(5);
    expect(adminRes.body.visitorAction).toBe('deactivated_message');
  });

  it('personal export returns strictly public card details and zero company leads/analytics', async () => {
    const res = await request(app.getHttpServer())
      .get(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}/personal-export`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'employee')
      .set('x-user-id', PERSON_ALICE);

    expect(res.status).toBe(200);
    const exportData: PersonalCardExportResponse = res.body;

    expect(exportData.personName).toBe('Lead Software Architect');
    expect(exportData.companyName).toBe('Acme Technologies Pvt Ltd');
    expect(exportData.publicCardDetails).toMatchObject({
      designation: 'Lead Software Architect',
      businessId: 'OB-ACME-01',
    });
    expect(exportData.notice).toContain('Export contains only public digital business card details');

    // Strict security check: Leads and analytics are completely absent from export
    expect((exportData as unknown as Record<string, unknown>).leads).toBeUndefined();
    expect((exportData as unknown as Record<string, unknown>).analytics).toBeUndefined();
    expect((exportData as unknown as Record<string, unknown>).leadsCount).toBeUndefined();
  });

  it('allows offboarded seat to later be assigned to a new employee', async () => {
    // 1. Offboard Alice
    await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}:offboard`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .send({ visitorAction: 'redirect_company' });

    // 2. Assign to Charlie
    const assignRes = await request(app.getHttpServer())
      .post(`/orgs/${TENANT_A}/seats/${SEAT_ALICE}/assign`)
      .set('x-tenant-id', TENANT_A)
      .set('x-user-role', 'owner')
      .send({ personId: 'PERSON-CHARLIE-03' });

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.personId).toBe('PERSON-CHARLIE-03');
    expect(assignRes.body.status).toBe('active');
    expect(assignRes.body.cardBinding.cardId).toBe(SEAT_ALICE); // Binding preserved!
  });
});
