import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus, TenantContext } from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { CardsEnvConfig } from '../src/config/env.js';
import { FakeRevalidationNotifier } from '../src/infrastructure/revalidation-notifier.js';
import { MongoCardRepository } from '../src/infrastructure/mongo-card.repository.js';
import { MongoShortLinkRepository } from '../src/infrastructure/mongo-short-link.repository.js';
import { MongoLeadRepository } from '../src/infrastructure/mongo-lead.repository.js';
import type { LeadProps } from '../src/domain/lead.js';
import { MongoAnalyticsEventRepository } from '../src/infrastructure/mongo-analytics-event.repository.js';

describe('F16 Offboarding Cards Repoint & Lead Handover (Internal Cards API)', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;
  let app: INestApplication;
  let eventBus: InMemoryEventBus;
  let revalidationNotifier: FakeRevalidationNotifier;

  let cardRepo: MongoCardRepository;
  let shortLinkRepo: MongoShortLinkRepository;
  let leadRepo: MongoLeadRepository;
  let analyticsRepo: MongoAnalyticsEventRepository;

  const TENANT_A = 'TENANT-REPOINT-A';
  const SEAT_A = 'SEAT-OFFBOARDED-01';
  const SEAT_SUCCESSOR = 'SEAT-SUCCESSOR-02';
  const SERVICE_KEY = 'cards-internal-service-key-32chars';

  const testConfig: CardsEnvConfig = {
    nodeEnv: 'test',
    port: 4007,
    appUrl: 'http://localhost:3000',
    mongoUri: '',
    webPublicUrl: 'http://localhost:3001',
    shortLinkBaseUrl: 'https://obg.in',
    internalServiceKey: SERVICE_KEY,
    revalidationSigningSecret: 'test-secret-at-least-32-characters-long',
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    testConfig.mongoUri = mongod.getUri();
    connectionHandle = await connectMongo(mongod.getUri());

    eventBus = new InMemoryEventBus();
    revalidationNotifier = new FakeRevalidationNotifier();

    app = await createApp({
      envConfig: testConfig,
      connectionHandle,
      eventBus,
      revalidationNotifier,
    });
    await app.init();

    cardRepo = app.get(MongoCardRepository);
    shortLinkRepo = app.get(MongoShortLinkRepository);
    leadRepo = app.get(MongoLeadRepository);
    analyticsRepo = app.get(MongoAnalyticsEventRepository);
  }, 120000);

  afterAll(async () => {
    if (app) await app.close();
    if (connectionHandle) await connectionHandle.close();
    if (mongod) await mongod.stop();
  });

  it('rejects internal requests without service key (401)', async () => {
    const res = await request(app.getHttpServer())
      .post('/internal/cards/repoint')
      .send({
        tenantId: TENANT_A,
        cardId: SEAT_A,
        visitorAction: 'redirect_company',
      });

    expect(res.status).toBe(401);
  });

  it('re-points short link to successor while keeping immutable /r/:code', async () => {
    // 1. Seed card and short link
    await TenantContext.run(TENANT_A, async () => {
      await cardRepo.save({
        id: SEAT_A,
        tenantId: TENANT_A,
        ownerType: 'seat',
        ownerId: SEAT_A,
        slug: 'acme/alice',
        templateId: 'classic-charcoal',
        status: 'published',
        language: 'en',
        sections: [],
        verifiedBadge: true,
        approvalRequired: false,
        aggregateVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await shortLinkRepo.save({
        id: 'SL-ALICE',
        tenantId: TENANT_A,
        code: 'alice123',
        shortUrl: 'https://obg.in/alice123',
        targetType: 'card',
        targetId: SEAT_A,
        destinationUrl: 'http://localhost:3001/c/acme/alice',
        source: 'default',
        status: 'active',
        isExternal: false,
        aggregateVersion: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });

    // 2. Call repoint to successor
    const res = await request(app.getHttpServer())
      .post('/internal/cards/repoint')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        cardId: SEAT_A,
        visitorAction: 'redirect_successor',
        redirectUrl: 'http://localhost:3001/c/acme/bob',
      });

    expect(res.status).toBe(200);
    expect(res.body.newDestinationUrl).toBe('http://localhost:3001/c/acme/bob');

    // 3. Verify short link in DB: code is strictly preserved, destination updated
    const updatedShortLink = await TenantContext.run(TENANT_A, () =>
      shortLinkRepo.findById('SL-ALICE')
    );
    expect(updatedShortLink?.code).toBe('alice123'); // strictly immutable
    expect(updatedShortLink?.destinationUrl).toBe('http://localhost:3001/c/acme/bob');

    // 4. Verify original card marked deactivated
    const updatedCard = await TenantContext.run(TENANT_A, () => cardRepo.findById(SEAT_A));
    expect(updatedCard?.status).toBe('deactivated');
  });

  it('gathers handover lead & engagement stats and transfers leads to successor', async () => {
    await TenantContext.run(TENANT_A, async () => {
      // Seed a lead for SEAT_A
      await leadRepo.save({
        id: 'LEAD-101',
        tenantId: TENANT_A,
        cardId: SEAT_A,
        name: 'Prospect Client',
        phone: '+919876543210',
        phoneBlindIndex: 'blind-hash-1',
        consent: true,
        source: 'shareback',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Seed analytics events
      await analyticsRepo.save({
        id: 'EVT-1',
        tenantId: TENANT_A,
        cardId: SEAT_A,
        eventType: 'card_viewed',
        timestamp: new Date().toISOString(),
        metadata: {},
      });
      await analyticsRepo.save({
        id: 'EVT-2',
        tenantId: TENANT_A,
        cardId: SEAT_A,
        eventType: 'contact_saved',
        timestamp: new Date().toISOString(),
        metadata: {},
      });
    });

    const res = await request(app.getHttpServer())
      .post('/internal/cards/handover-leads')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        cardId: SEAT_A,
        transferToSeatId: SEAT_SUCCESSOR,
      });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      leadCount: 1,
      openFollowUpCount: 0,
      viewsCount: 1,
      savesCount: 1,
      sharesCount: 0,
    });

    // Verify lead was transferred
    const lead = await TenantContext.run(TENANT_A, () => leadRepo.findById('LEAD-101'));
    expect(lead?.transferredToSeatId).toBe(SEAT_SUCCESSOR);
  });

  it('hands over open follow-ups with their history, and sends the new owner one message', async () => {
    const SEAT_LEAVING = 'SEAT-LEAVING-FOLLOWUP';
    const handed: Array<{ payload: Record<string, unknown> }> = [];
    eventBus.subscribe('lead.handed_over', async (e) => void handed.push(e as unknown as { payload: Record<string, unknown> }));
    await TenantContext.run(TENANT_A, async () => {
      for (const [id, patch] of [
        ['LEAD-F1', { status: 'contacted', followUpAt: new Date('2026-11-01T05:00:00.000Z') }],
        ['LEAD-F2', { status: 'won', followUpAt: new Date('2026-11-01T05:00:00.000Z') }],
        ['LEAD-F3', { status: 'new' }],
      ] as const) {
        await leadRepo.save({
          id,
          tenantId: TENANT_A,
          cardId: SEAT_LEAVING,
          ownerSeatId: SEAT_LEAVING,
          name: 'Demo Lead',
          phone: '+919000000000',
          phoneBlindIndex: `blind-${id}`,
          consent: true,
          source: 'shareback',
          createdAt: new Date('2026-10-01T05:00:00.000Z'),
          updatedAt: new Date('2026-10-01T05:00:00.000Z'),
          ...patch,
        } as unknown as LeadProps);
      }
    });
    const res = await request(app.getHttpServer())
      .post('/internal/cards/handover-leads')
      .set('x-service-key', SERVICE_KEY)
      .send({ tenantId: TENANT_A, cardId: SEAT_LEAVING, transferToSeatId: SEAT_SUCCESSOR });
    expect(res.body).toMatchObject({ leadCount: 3, openFollowUpCount: 1 });
    const kept = await TenantContext.run(TENANT_A, () => leadRepo.findById('LEAD-F1'));
    expect(kept?.transferredToSeatId).toBe(SEAT_SUCCESSOR);
    expect(kept?.status).toBe('contacted');
    expect(kept?.followUpAt).toEqual(new Date('2026-11-01T05:00:00.000Z'));
    expect(handed).toHaveLength(1);
    expect(handed[0].payload).toMatchObject({ fromCardId: SEAT_LEAVING, toSeatId: SEAT_SUCCESSOR, leadCount: 3, openFollowUps: 1 });
    expect(JSON.stringify(handed[0].payload)).not.toContain('Demo Lead');
  });

  it('serves neutral offboarded visitor view with custom departure message and zero personal contacts for deactivated cards', async () => {
    // Repoint with custom message
    await request(app.getHttpServer())
      .post('/internal/cards/repoint')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        cardId: SEAT_A,
        visitorAction: 'deactivated_message',
        customMessage: 'Alice has moved on to new ventures. Please reach out to sales@acme.example.com',
      });

    // Public card view
    const publicRes = await request(app.getHttpServer()).get('/public/c/acme/alice');
    expect(publicRes.status).toBe(200);
    const view = publicRes.body;
    expect(view.status).toBe('offboarded');
    expect(view.offboardedDetails?.customMessage).toBe(
      'Alice has moved on to new ventures. Please reach out to sales@acme.example.com'
    );
    // Security check: sections must be stripped (zero personal phone, email, socials)
    expect(view.sections).toHaveLength(0);
    expect(view.person).toBeUndefined();
  });
});
