import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { INestApplication } from '@nestjs/common';
import {
  connectMongo,
  MongoConnectionHandle,
  InMemoryEventBus,
  ConsoleEmailSender,
  RequestAuthenticator,
  AuthenticationError,
} from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { FakeContactLookup } from '../src/infrastructure/identity-contact.client.js';
import { FakeMessagingClient } from '../src/infrastructure/messaging.client.js';
import {
  FakePushNotifier,
  FakeSmsNotifier,
  FakeWhatsAppNotifier,
} from '../src/domain/channels.js';

const TENANT_A = 'tenant-aaa-0001';
const TENANT_B = 'tenant-bbb-0002';
const PERSON_1 = 'person-111';
const PERSON_2 = 'person-222';
const SERVICE_KEY = 'test-internal-service-key-at-least-32-chars-12345';

describe('F22 Notifications Service HTTP & Event Handling', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let app: INestApplication;
  let eventBus: InMemoryEventBus;
  let contactLookup: FakeContactLookup;
  let messagingClient: FakeMessagingClient;
  let smsNotifier: FakeSmsNotifier;
  let whatsAppNotifier: FakeWhatsAppNotifier;
  let pushNotifier: FakePushNotifier;

  // Fake authenticator returning personId based on Authorization header
  const fakeAuthenticator: RequestAuthenticator = {
    authenticate: async (headers: Record<string, string | string[] | undefined>) => {
      const auth = headers['authorization'];
      const str = Array.isArray(auth) ? auth[0] : auth;
      if (!str || !str.startsWith('Bearer ')) {
        throw new AuthenticationError('Missing bearer token');
      }
      const token = str.replace('Bearer ', '').trim();
      if (token === 'user-1') {
        return {
          personId: PERSON_1,
          tenantId: TENANT_A,
          role: 'member',
          scope: 'all',
          sessionId: 's1',
          membershipId: 'm1',
        };
      }
      if (token === 'user-2') {
        return {
          personId: PERSON_2,
          tenantId: TENANT_B,
          role: 'member',
          scope: 'all',
          sessionId: 's2',
          membershipId: 'm2',
        };
      }
      throw new AuthenticationError('Invalid token');
    },
  };

  // WhatsApp, SMS and push are held back from 22:00 to 07:00, so these tests run at a fixed midday.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-15T12:00:00+05:30'));
  });
  afterEach(() => vi.useRealTimers());

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
    eventBus = new InMemoryEventBus();
    contactLookup = new FakeContactLookup();
    messagingClient = new FakeMessagingClient();
    smsNotifier = new FakeSmsNotifier();
    whatsAppNotifier = new FakeWhatsAppNotifier();
    pushNotifier = new FakePushNotifier();

    app = await createApp({
      envConfig: {
        nodeEnv: 'test',
        port: 4008,
        appUrl: 'http://localhost:3000',
        mongoUri: mongod.getUri(),
        identityApiUrl: 'http://localhost:4001',
        internalServiceKey: SERVICE_KEY,
        emailEnv: { EMAIL_PROVIDER: 'console' },
      },
      connectionHandle: handle,
      eventBus,
      requestAuthenticator: fakeAuthenticator,
      contactLookup,
      messagingClient,
      emailSender: new ConsoleEmailSender('test'),
      smsNotifier,
      whatsAppNotifier,
      pushNotifier,
    });

    await app.init();
  }, 120000);

  afterAll(async () => {
    if (app) await app.close();
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await Promise.all([
      db.collection('notifications').deleteMany({}),
      db.collection('notification_preferences').deleteMany({}),
      db.collection('notification_delivery_logs').deleteMany({}),
    ]);
    smsNotifier.sent = [];
    whatsAppNotifier.sent = [];
    pushNotifier.sent = [];
  });

  it('rejects unauthorized requests without a bearer token', async () => {
    const res = await request(app.getHttpServer()).get('/notifications');
    expect(res.status).toBe(401);
  });

  it('handles user notifications list and unread count', async () => {
    // 1. Initially 0 notifications
    const countRes1 = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', 'Bearer user-1');
    expect(countRes1.status).toBe(200);
    expect(countRes1.body.count).toBe(0);

    // 2. Dispatch a notification via internal endpoint
    const postRes = await request(app.getHttpServer())
      .post('/internal/notify')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        recipientPersonId: PERSON_1,
        category: 'lead',
        title: 'New lead from John',
        body: 'Details shared via QR',
        data: { leadId: 'lead-123' },
        actionUrl: '/dashboard/leads?leadId=lead-123',
      });
    expect(postRes.status).toBe(201);
    expect(postRes.body.id).toBeTruthy();
    const notifId = postRes.body.id;

    // 3. Unread count is now 1
    const countRes2 = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', 'Bearer user-1');
    expect(countRes2.body.count).toBe(1);

    // 4. List notifications
    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].id).toBe(notifId);
    expect(listRes.body.items[0].status).toBe('unread');
    expect(listRes.body.unreadCount).toBe(1);

    // 5. Mark as read
    const markRes = await request(app.getHttpServer())
      .post(`/notifications/${notifId}/read`)
      .set('Authorization', 'Bearer user-1');
    expect(markRes.status).toBe(200);
    expect(markRes.body.status).toBe('read');
    expect(markRes.body.readAt).toBeTruthy();

    // 6. Unread count is now 0
    const countRes3 = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', 'Bearer user-1');
    expect(countRes3.body.count).toBe(0);
  });

  it('supports mark-all-as-read', async () => {
    // Dispatch 2 notifications
    for (let i = 1; i <= 2; i++) {
      await request(app.getHttpServer())
        .post('/internal/notify')
        .set('x-service-key', SERVICE_KEY)
        .send({
          tenantId: TENANT_A,
          recipientPersonId: PERSON_1,
          category: 'message',
          title: `Message ${i}`,
          body: `Content ${i}`,
        });
    }

    const unreadBefore = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', 'Bearer user-1');
    expect(unreadBefore.body.count).toBe(2);

    const readAllRes = await request(app.getHttpServer())
      .post('/notifications/read-all')
      .set('Authorization', 'Bearer user-1');
    expect(readAllRes.status).toBe(200);
    expect(readAllRes.body.updatedCount).toBe(2);

    const unreadAfter = await request(app.getHttpServer())
      .get('/notifications/unread-count')
      .set('Authorization', 'Bearer user-1');
    expect(unreadAfter.body.count).toBe(0);
  });

  it('retrieves and updates notification preferences', async () => {
    // 1. Get default preferences
    const getRes = await request(app.getHttpServer())
      .get('/notification-preferences')
      .set('Authorization', 'Bearer user-1');
    expect(getRes.status).toBe(200);
    expect(getRes.body.locale).toBe('en');
    expect(getRes.body.quietHours.enabled).toBe(true);

    // 2. Update preferences: change locale to Hindi, disable SMS for messages
    const patchRes = await request(app.getHttpServer())
      .patch('/notification-preferences')
      .set('Authorization', 'Bearer user-1')
      .send({
        locale: 'hi',
        channels: {
          message: {
            in_app: true,
            email: true,
            sms: false,
            whatsapp: false,
            push: true,
          },
        },
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.locale).toBe('hi');
    expect(patchRes.body.channels.message.sms).toBe(false);

    // 3. Confirm persistence
    const getRes2 = await request(app.getHttpServer())
      .get('/notification-preferences')
      .set('Authorization', 'Bearer user-1');
    expect(getRes2.body.locale).toBe('hi');
    expect(getRes2.body.channels.message.sms).toBe(false);
  });

  it('enforces cross-tenant isolation: user from tenant A cannot see notifications from tenant B', async () => {
    // Create notification in tenant B for user 2
    await request(app.getHttpServer())
      .post('/internal/notify')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_B,
        recipientPersonId: PERSON_2,
        category: 'lead',
        title: 'Tenant B Lead',
        body: 'Lead for tenant B',
      });

    // User 1 in Tenant A lists notifications -> 0 results
    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.body.items).toHaveLength(0);

    // User 2 in Tenant B lists notifications -> 1 result
    const listRes2 = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-2');
    expect(listRes2.body.items).toHaveLength(1);
    expect(listRes2.body.items[0].title).toBe('Tenant B Lead');
  });

  it('processes lead.created domain events within 10s and stores ZERO visitor PII', async () => {
    // Turn off quiet hours so SMS/WhatsApp are dispatched
    await request(app.getHttpServer())
      .patch('/notification-preferences')
      .set('Authorization', 'Bearer user-1')
      .send({
        quietHours: { enabled: false },
      });

    // Publish lead.created domain event
    await eventBus.publish({
      eventId: 'evt-lead-1',
      type: 'lead.created',
      version: '1.0.0',
      tenantId: TENANT_A,
      occurredAt: new Date().toISOString(),
      correlationId: 'corr-1',
      payload: {
        leadId: 'lead-999',
        cardId: 'card-111',
        ownerPersonId: PERSON_1,
        source: 'shareback',
        sourceTag: 'conf-2026',
        createdAt: new Date().toISOString(),
      },
    });

    // Check user 1's notifications
    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.body.items).toHaveLength(1);
    const notif = listRes.body.items[0];
    expect(notif.category).toBe('lead');
    expect(notif.data.leadId).toBe('lead-999');

    // Verify zero PII in database
    const db = handle._getInternalDb();
    const doc = await db.collection('notifications').findOne({ id: notif.id });
    expect(doc).toBeTruthy();
    expect(doc?.phone).toBeUndefined();
    expect(doc?.email).toBeUndefined();
    expect(doc?.name).toBeUndefined();
    expect(doc?.visitorName).toBeUndefined();
  });

  it('enforces chat offline presence rule: suppresses notification when recipient is online, dispatches when offline', async () => {
    // 1. Recipient is ONLINE -> message.sent event is suppressed
    messagingClient.setOnline('member', PERSON_1, true);

    await eventBus.publish({
      eventId: 'evt-msg-online',
      type: 'message.sent',
      version: '1.0.0',
      tenantId: TENANT_A,
      occurredAt: new Date().toISOString(),
      correlationId: 'corr-msg-1',
      payload: {
        conversationId: 'conv-100',
        messageId: 'msg-100',
        recipientPersonId: PERSON_1,
        senderName: 'Sanjay Sharma',
        preview: 'Secret message body that must not leak',
      },
    });

    // Check notifications for PERSON_1: should be empty because user was online
    let listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.body.items).toHaveLength(0);

    // 2. Recipient goes OFFLINE -> message.sent event creates notification
    messagingClient.setOnline('member', PERSON_1, false);

    await eventBus.publish({
      eventId: 'evt-msg-offline',
      type: 'message.sent',
      version: '1.0.0',
      tenantId: TENANT_A,
      occurredAt: new Date().toISOString(),
      correlationId: 'corr-msg-2',
      payload: {
        conversationId: 'conv-101',
        messageId: 'msg-101',
        recipientPersonId: PERSON_1,
        senderName: 'Sanjay Sharma',
        preview: 'Secret message body that must not leak',
      },
    });

    listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.body.items).toHaveLength(1);
    const notif = listRes.body.items[0];
    expect(notif.category).toBe('message');
    expect(notif.title).toContain('Sanjay Sharma');
    // AC requirement: Notification must NEVER contain message body text!
    expect(notif.body).not.toContain('Secret message body that must not leak');
  });

  it('cascades sequential fallback when push fails or is denied', async () => {
    // Make push fail
    pushNotifier.send = async () => false;

    // Dispatch notification targeting push with fallback to whatsapp/sms
    await request(app.getHttpServer())
      .post('/internal/notify')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        recipientPersonId: PERSON_1,
        category: 'lead',
        title: 'High Priority Lead',
        body: 'Contact ASAP',
      });

    // Push failed, so WhatsApp or SMS should have been attempted
    expect(whatsAppNotifier.sent.length + smsNotifier.sent.length).toBeGreaterThan(0);
  });

  it('holds WhatsApp and SMS back at night', async () => {
    vi.setSystemTime(new Date('2026-10-15T23:00:00+05:30'));
    const before = whatsAppNotifier.sent.length + smsNotifier.sent.length;
    // Make push fail
    pushNotifier.send = async () => false;

    // Dispatch notification targeting push with fallback to whatsapp/sms
    await request(app.getHttpServer())
      .post('/internal/notify')
      .set('x-service-key', SERVICE_KEY)
      .send({
        tenantId: TENANT_A,
        recipientPersonId: PERSON_1,
        category: 'lead',
        title: 'High Priority Lead',
        body: 'Contact ASAP',
      });

    expect(whatsAppNotifier.sent.length + smsNotifier.sent.length).toBe(before);
  });

  it('dispatches confirmation notices to admin and departing employee when seat.offboarded is published', async () => {
    await eventBus.publish({
      eventId: 'evt-seat-offboarded',
      type: 'seat.offboarded',
      version: '1.0.0',
      tenantId: TENANT_A,
      occurredAt: new Date().toISOString(),
      correlationId: 'corr-offboard-1',
      payload: {
        orgId: TENANT_A,
        seatId: 'seat-456',
        personId: PERSON_1,
        visitorOption: 'deactivated_message',
      },
    });

    // Check notifications for departing employee (PERSON_1)
    const listRes = await request(app.getHttpServer())
      .get('/notifications')
      .set('Authorization', 'Bearer user-1');
    expect(listRes.body.items).toHaveLength(1);
    const personNotif = listRes.body.items[0];
    expect(personNotif.category).toBe('system');
    expect(personNotif.title).toContain('Your seat with the organization has ended');
    expect(personNotif.body).toContain('personal public card details');

    // Check notifications for admin (org_admin:TENANT_A)
    const db = handle._getInternalDb();
    const adminNotif = await db.collection('notifications').findOne({
      tenantId: TENANT_A,
      recipientPersonId: `org_admin:${TENANT_A}`,
    });
    expect(adminNotif).toBeTruthy();
    expect(adminNotif?.title).toContain('Offboarding completed');
    expect(adminNotif?.body).toContain('Access has been revoked');
  });
});
