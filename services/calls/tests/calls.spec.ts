import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { INestApplication } from '@nestjs/common';
import { createApp } from '../src/app.js';
import {
  connectMongo,
  RequestAuthenticator,
  AuthenticationError,
  InMemoryEventBus,
  MongoConnectionHandle,
} from '@onebridge/shared';
import { FakeEnquiryRoutingClient } from '../src/infrastructure/cards-routing.client.js';

describe('Calls Service (N11 Request a Call)', () => {
  let mongod: MongoMemoryServer;
  let app: INestApplication;
  let connectionHandle: MongoConnectionHandle;
  let eventBus: InMemoryEventBus;
  let routingClient: FakeEnquiryRoutingClient;
  const encryptionKey = Buffer.from('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'hex');
  const serviceKey = 'test-internal-service-key-123';

  const requesterPersonId = 'person_requester_1';
  const receiverPersonId = 'person_receiver_2';
  const companyId = 'org_acme_corp';
  const companyAdminId = 'person_acme_admin';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connectionHandle = await connectMongo(mongod.getUri());
  });

  afterAll(async () => {
    if (connectionHandle) await connectionHandle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    eventBus = new InMemoryEventBus();
    routingClient = new FakeEnquiryRoutingClient();
    routingClient.routes.set(companyId, { seatId: 'seat_sales_1', personId: 'person_sales_rep' });

    const auth: RequestAuthenticator = {
      authenticate: async (headers: Record<string, string | string[] | undefined>) => {
        const authHeader = headers['authorization'];
        const str = Array.isArray(authHeader) ? authHeader[0] : authHeader;
        if (!str || !str.startsWith('Bearer ')) {
          throw new AuthenticationError('Missing bearer token');
        }
        const token = str.replace('Bearer ', '').trim();
        if (token === 'req-token') {
          return { personId: requesterPersonId, tenantId: 'global', role: 'member', via: 'token' };
        }
        if (token === 'recv-token') {
          return { personId: receiverPersonId, tenantId: 'global', role: 'member', via: 'token' };
        }
        if (token === 'admin-token') {
          return { personId: companyAdminId, tenantId: companyId, role: 'admin', via: 'token' };
        }
        if (token === 'other-token') {
          return { personId: 'person_intruder', tenantId: 'org_other_company', role: 'admin', via: 'token' };
        }
        throw new AuthenticationError('Invalid token');
      },
    } as unknown as RequestAuthenticator;

    app = await createApp({
      connectionHandle,
      eventBus,
      routingClient,
      requestAuthenticator: auth,
      encryptionKey,
      envConfig: {
        nodeEnv: 'test',
        port: 0,
        mongoUri: mongod.getUri(),
        identityApiUrl: 'http://localhost:4001',
        cardsApiUrl: 'http://localhost:4003',
        messagingApiUrl: 'http://localhost:4007',
        internalServiceKey: serviceKey,
        encryptionKey: encryptionKey.toString('hex'),
      },
    });

    await app.init();

    const db = connectionHandle._getInternalDb();
    await db.collection('call_requests').deleteMany({});
  });

  afterEach(async () => {
    if (app) await app.close();
  });

  it('creates a call request to a member with encrypted phone and slots', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

    const res = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'sales_enquiry',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        note: 'Interested in partnering with your firm',
        phone: '+919876543210',
        consent: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('requested');
    expect(res.body.requester.id).toBe(requesterPersonId);
    expect(res.body.receiver.id).toBe(receiverPersonId);
    expect(res.body.slots.length).toBe(1);

    // D-CONTACT: requesterPhone is NOT revealed in requested state
    expect(res.body.requesterPhone).toBeUndefined();

    // Verify phone is encrypted at rest in Mongo
    const db = connectionHandle._getInternalDb();
    const doc = await db.collection('call_requests').findOne({ id: res.body.id });
    expect(doc).toBeDefined();
    expect(doc!.encryptedPhone).toBeDefined();
    expect(doc!.encryptedPhone.ciphertext).toBeDefined();
    expect(doc!.encryptedPhone.ciphertext).not.toContain('+919876543210');
    expect(doc!.phoneBlindIndex).toBeDefined();

    // Verify event published
    const events = eventBus.published.filter((e) => e.type === 'call_request.created');
    expect(events.length).toBe(1);
    expect(events[0].payload.callRequestId).toBe(res.body.id);
  });

  it('enforces 1 open request rule (409 Conflict)', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

    const first = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'support',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    expect(first.status).toBe(201);

    // Second request to same receiver
    const second = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'other',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    expect(second.status).toBe(409);
    expect(second.body.detail).toContain('open call request');
  });

  it('rejects invalid slots and missing consent with 400 Bad Request', async () => {
    // Missing consent
    const resNoConsent = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'support',
        slots: [{ start: '2026-11-01T10:00:00Z', end: '2026-11-01T11:00:00Z' }],
        language: 'en',
        phone: '+919876543210',
        consent: false,
      });
    expect(resNoConsent.status).toBe(400);

    // Invalid slots (start after end)
    const resBadSlot = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'support',
        slots: [{ start: '2026-11-01T11:00:00Z', end: '2026-11-01T10:00:00Z' }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    expect(resBadSlot.status).toBe(400);
  });

  it('handles company routing, acceptance and reveals phone to receiver after accept', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

    // Create request to company
    const createRes = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'company', id: companyId },
        topic: 'partnership',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'hi',
        phone: '+919876543210',
        consent: true,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.routedSeatId).toBe('seat_sales_1');

    const requestId = createRes.body.id;

    // Company Admin accepts and schedules
    const acceptRes = await request(app.getHttpServer())
      .post(`/call-requests/${requestId}/accept`)
      .set('Authorization', 'Bearer admin-token')
      .set('X-Tenant-Id', companyId)
      .send({
        scheduledAt: slotStart,
      });

    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.status).toBe('scheduled');
    expect(acceptRes.body.scheduledAt).toBe(slotStart);

    // D-CONTACT: Receiver sees decrypted phone AFTER acceptance!
    expect(acceptRes.body.requesterPhone).toBe('+919876543210');

    // Requester viewing the request sees scheduled status, but never receiver phone
    const reqView = await request(app.getHttpServer())
      .get(`/call-requests/${requestId}`)
      .set('Authorization', 'Bearer req-token');
    expect(reqView.status).toBe(200);
    expect(reqView.body.status).toBe('scheduled');
    expect(reqView.body.requesterPhone).toBeUndefined();
  });

  it('supports propose new time, proposal response, and completion outcome', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();
    const newProposedTime = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const createRes = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'member', id: receiverPersonId },
        topic: 'support',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    const requestId = createRes.body.id;

    // Receiver proposes another time
    const propRes = await request(app.getHttpServer())
      .post(`/call-requests/${requestId}/propose`)
      .set('Authorization', 'Bearer recv-token')
      .send({
        proposedAt: newProposedTime,
        note: 'I am traveling on those slots. Can we do day after tomorrow?',
      });
    expect(propRes.status).toBe(200);
    expect(propRes.body.status).toBe('rescheduling');
    expect(propRes.body.proposedAt).toBe(newProposedTime);

    // Requester accepts proposed time
    const respRes = await request(app.getHttpServer())
      .post(`/call-requests/${requestId}/respond-proposal`)
      .set('Authorization', 'Bearer req-token')
      .send({ accept: true });
    expect(respRes.status).toBe(200);
    expect(respRes.body.status).toBe('scheduled');
    expect(respRes.body.scheduledAt).toBe(newProposedTime);

    // Receiver records outcome as completed
    const outcomeRes = await request(app.getHttpServer())
      .post(`/call-requests/${requestId}/outcome`)
      .set('Authorization', 'Bearer recv-token')
      .send({ outcome: 'completed' });
    expect(outcomeRes.status).toBe(200);
    expect(outcomeRes.body.status).toBe('completed');
  });

  it('enforces cross-tenant authorization (403 Forbidden)', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

    const createRes = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'company', id: companyId },
        topic: 'sales_enquiry',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    const requestId = createRes.body.id;

    // Intruder from another company attempts to view
    const intruderRes = await request(app.getHttpServer())
      .get(`/call-requests/${requestId}`)
      .set('Authorization', 'Bearer other-token')
      .set('X-Tenant-Id', 'org_other_company');
    expect(intruderRes.status).toBe(403);
  });

  it('provides internal lead info endpoint for Cards service integration', async () => {
    const slotStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const slotEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

    const createRes = await request(app.getHttpServer())
      .post('/call-requests')
      .set('Authorization', 'Bearer req-token')
      .send({
        to: { type: 'company', id: companyId },
        topic: 'sales_enquiry',
        slots: [{ start: slotStart, end: slotEnd }],
        language: 'en',
        phone: '+919876543210',
        consent: true,
      });
    const requestId = createRes.body.id;

    // Internal endpoint without service key is rejected
    const unauth = await request(app.getHttpServer()).get(`/internal/calls/${requestId}/lead-info`);
    expect(unauth.status).toBe(401);

    // Internal endpoint with valid service key succeeds and decrypts phone
    const res = await request(app.getHttpServer())
      .get(`/internal/calls/${requestId}/lead-info`)
      .set('x-service-key', serviceKey);

    expect(res.status).toBe(200);
    expect(res.body.phone).toBe('+919876543210');
    expect(res.body.requesterPersonId).toBe(requesterPersonId);
    expect(res.body.tenantId).toBe(companyId);
  });
});
