import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  TenantContext,
  TenantIsolationError,
  MongoConnectionHandle,
  connectMongo,
  EmailSender,
} from '@onebridge/shared';
import {
  MongoNotificationRepository,
  MongoNotificationPreferencesRepository,
  MongoDeliveryLogRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { NotificationsService } from '../src/application/notifications.service.js';
import { defaultNotificationPreferences } from '../src/domain/notification.js';

describe('F22 Notifications Cross-Tenant Isolation Verification Suite', () => {
  let mongoServer: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let notifRepo: MongoNotificationRepository;
  let prefsRepo: MongoNotificationPreferencesRepository;
  let deliveryLogsRepo: MongoDeliveryLogRepository;
  let service: NotificationsService;

  const TENANT_A = 'tenant-alpha-001';
  const TENANT_B = 'tenant-bravo-002';
  const PERSON_A = 'person-alpha-user';
  const PERSON_B = 'person-bravo-user';

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    handle = await connectMongo(mongoServer.getUri(), 'test_notifications_isolation');

    notifRepo = new MongoNotificationRepository(handle);
    prefsRepo = new MongoNotificationPreferencesRepository(handle);
    deliveryLogsRepo = new MongoDeliveryLogRepository(handle);

    await notifRepo.createIndexes();
    await prefsRepo.createIndexes();
    await deliveryLogsRepo.createIndexes();

    service = new NotificationsService(
      notifRepo,
      prefsRepo,
      deliveryLogsRepo,
      { getContacts: async () => ({ email: 'a@example.com', phone: '+919876543210' }) },
      { send: async () => undefined } as EmailSender,
      { send: async () => true },
      { send: async () => true },
      { send: async () => true }
    );
  });

  afterAll(async () => {
    await handle.close();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await db.collection('notifications').deleteMany({});
    await db.collection('notification_preferences').deleteMany({});
    await db.collection('notification_delivery_logs').deleteMany({});
  });

  describe('1. Notifications Collection Isolation', () => {
    it('prevents Tenant B from viewing or listing Tenant A notifications', async () => {
      // Create notification under Tenant A
      const notifA = await service.dispatch(TENANT_A, {
        recipientPersonId: PERSON_A,
        category: 'lead',
        title: 'Confidential Lead Alpha',
        body: 'Lead details for Tenant A only',
      });

      // Tenant A can query their notification
      const listA = await service.list(TENANT_A, PERSON_A);
      expect(listA.total).toBe(1);
      expect(listA.items[0].id).toBe(notifA.id);
      expect(listA.items[0].title).toBe('Confidential Lead Alpha');

      // Tenant B queries same personId under Tenant B context → 0 items
      const listB = await service.list(TENANT_B, PERSON_A);
      expect(listB.total).toBe(0);
      expect(listB.items).toHaveLength(0);

      // Verify unread count is strictly isolated
      const countA = await service.getUnreadCount(TENANT_A, PERSON_A);
      expect(countA).toBe(1);

      const countB = await service.getUnreadCount(TENANT_B, PERSON_A);
      expect(countB).toBe(0);
    });

    it('rejects cross-tenant mark-as-read mutations', async () => {
      const notifA = await service.dispatch(TENANT_A, {
        recipientPersonId: PERSON_A,
        category: 'security',
        title: 'Security Alert Alpha',
        body: 'New login detected from IP 192.168.1.1',
      });

      // Tenant B tries to mark Tenant A's notification as read
      const markResult = await service.markAsRead(TENANT_B, PERSON_B, notifA.id);
      expect(markResult).toBeNull();

      // Verify Tenant A's notification remains unread
      const verifyA = await service.list(TENANT_A, PERSON_A);
      expect(verifyA.items[0].status).toBe('unread');
    });

    it('rejects writing a notification document with mismatched tenantId', async () => {
      await TenantContext.run(TENANT_A, async () => {
        const maliciousDoc = {
          id: 'notif-evil',
          tenantId: TENANT_B, // Mismatched tenant
          recipientPersonId: PERSON_B,
          category: 'system' as const,
          channels: ['in_app' as const],
          title: 'Poison Pill',
          body: 'Cross-tenant injection',
          status: 'unread' as const,
          createdAt: new Date().toISOString(),
        };

        await expect(notifRepo.insertOne(maliciousDoc)).rejects.toThrow(TenantIsolationError);
      });
    });
  });

  describe('2. Notification Preferences Isolation', () => {
    it('isolates user preferences per tenant', async () => {
      const prefsA = defaultNotificationPreferences(TENANT_A, PERSON_A);
      prefsA.quietHours.start = '23:30';
      prefsA.quietHours.end = '06:30';
      prefsA.locale = 'hi';

      await TenantContext.run(TENANT_A, async () => {
        await prefsRepo.savePreferences(prefsA);
        const fetched = await prefsRepo.findByPerson(PERSON_A);
        expect(fetched?.locale).toBe('hi');
        expect(fetched?.quietHours.start).toBe('23:30');
      });

      // Tenant B context querying the same personId returns null
      await TenantContext.run(TENANT_B, async () => {
        const fetched = await prefsRepo.findByPerson(PERSON_A);
        expect(fetched).toBeNull();
      });
    });

    it('prevents cross-tenant preference tampering', async () => {
      const prefsA = defaultNotificationPreferences(TENANT_A, PERSON_A);

      await TenantContext.run(TENANT_A, async () => {
        await prefsRepo.savePreferences(prefsA);
      });

      // Tenant B tries to overwrite Tenant A's preferences
      await TenantContext.run(TENANT_B, async () => {
        const hijackedPrefs = {
          ...prefsA,
          tenantId: TENANT_A, // Attempt cross-tenant write
        };
        await expect(prefsRepo.savePreferences(hijackedPrefs)).rejects.toThrow(TenantIsolationError);
      });
    });
  });

  describe('3. Notification Delivery Logs Isolation', () => {
    it('strictly isolates delivery logs and delivery stats between tenants', async () => {
      // Log delivery for Tenant A
      await TenantContext.run(TENANT_A, async () => {
        await deliveryLogsRepo.logDelivery({
          id: 'log-A1',
          tenantId: TENANT_A,
          notificationId: 'notif-A1',
          channel: 'sms',
          provider: 'msg91_dlt',
          status: 'sent',
          attempts: 1,
          attemptedAt: new Date().toISOString(),
        });
      });

      // Log delivery for Tenant B
      await TenantContext.run(TENANT_B, async () => {
        await deliveryLogsRepo.logDelivery({
          id: 'log-B1',
          tenantId: TENANT_B,
          notificationId: 'notif-B1',
          channel: 'whatsapp',
          provider: 'whatsapp_business_msg91',
          status: 'failed',
          attempts: 1,
          attemptedAt: new Date().toISOString(),
          error: 'Rate limit exceeded',
        });
      });

      // Tenant A query
      const deliveriesA = await service.listDeliveries(TENANT_A);
      expect(deliveriesA.total).toBe(1);
      expect(deliveriesA.items[0].id).toBe('log-A1');
      expect(deliveriesA.items[0].channel).toBe('sms');

      const statsA = await service.getDeliveryStats(TENANT_A);
      expect(statsA.sent).toBe(1);
      expect(statsA.failed).toBe(0);

      // Tenant B query
      const deliveriesB = await service.listDeliveries(TENANT_B);
      expect(deliveriesB.total).toBe(1);
      expect(deliveriesB.items[0].id).toBe('log-B1');
      expect(deliveriesB.items[0].channel).toBe('whatsapp');

      const statsB = await service.getDeliveryStats(TENANT_B);
      expect(statsB.sent).toBe(0);
      expect(statsB.failed).toBe(1);
    });

    it('enforces tenant filter in global ops reviewer scope', async () => {
      await TenantContext.run(TENANT_A, async () => {
        await deliveryLogsRepo.logDelivery({
          id: 'log-A2',
          tenantId: TENANT_A,
          notificationId: 'notif-A2',
          channel: 'push',
          provider: 'webpush_vapid',
          status: 'sent',
          attempts: 1,
          attemptedAt: new Date().toISOString(),
        });
      });

      await TenantContext.run(TENANT_B, async () => {
        await deliveryLogsRepo.logDelivery({
          id: 'log-B2',
          tenantId: TENANT_B,
          notificationId: 'notif-B2',
          channel: 'email',
          provider: 'postmark',
          status: 'sent',
          attempts: 1,
          attemptedAt: new Date().toISOString(),
        });
      });

      // Global ops query without tenantId filter returns all
      const allLogs = await service.listDeliveries('global');
      expect(allLogs.total).toBe(2);

      // Global ops query with tenantIdFilter='tenant-alpha-001' scopes to Tenant A only
      const scopedLogsA = await service.listDeliveries('global', { tenantId: TENANT_A });
      expect(scopedLogsA.total).toBe(1);
      expect(scopedLogsA.items[0].id).toBe('log-A2');
      expect(scopedLogsA.items[0].tenantId).toBe(TENANT_A);
    });
  });
});
