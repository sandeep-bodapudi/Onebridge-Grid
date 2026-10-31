import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InMemoryEventBus } from '@onebridge/shared';
import { NotificationEventSubscriber } from '../src/application/notification-event-subscriber.js';
import { NotificationsService } from '../src/application/notifications.service.js';
import { DeliveryLog, FakePushNotifier, FakeSmsNotifier, FakeWhatsAppNotifier } from '../src/domain/channels.js';
import { ConsoleEmailSender } from '@onebridge/shared';
import { NotificationProps } from '../src/domain/notification.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../src/infrastructure/identity-contact.client.js';

describe('Notification Event Subscriber & SLA Latency Benchmarking', () => {
  let eventBus: InMemoryEventBus;
  let notifRepo: unknown;
  let prefsRepo: unknown;
  let logsRepo: unknown;
  let contactLookup: unknown;
  let service: NotificationsService;
  let subscriber: NotificationEventSubscriber;

  const dispatchedNotifications: NotificationProps[] = [];
  const loggedDeliveries: DeliveryLog[] = [];

  beforeEach(() => {
    dispatchedNotifications.length = 0;
    loggedDeliveries.length = 0;

    eventBus = new InMemoryEventBus();

    notifRepo = {
      insertOne: vi.fn().mockImplementation((doc) => {
        dispatchedNotifications.push(doc);
        return Promise.resolve(doc);
      }),
    };

    prefsRepo = {
      findByPerson: vi.fn().mockResolvedValue({
        tenantId: 'tenant-1',
        recipientPersonId: 'person-1',
        channels: {
          lead: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
          milestone: { in_app: true, email: true, sms: false, whatsapp: false, push: true },
          nfc: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
          billing: { in_app: true, email: true, sms: true, whatsapp: false, push: true },
          security: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
          system: { in_app: true, email: true, sms: false, whatsapp: false, push: true },
        },
        quietHours: { enabled: false, start: '22:00', end: '07:00', timezone: 'Asia/Kolkata' },
        locale: 'en',
      }),
      savePreferences: vi.fn().mockResolvedValue(undefined),
    };

    logsRepo = {
      logDelivery: vi.fn().mockImplementation((log) => {
        loggedDeliveries.push(log);
        return Promise.resolve();
      }),
    };

    contactLookup = {
      getContacts: vi.fn().mockResolvedValue({
        phone: '+919876543210',
        email: 'person@example.com',
      }),
    };

    service = new NotificationsService(
      notifRepo as MongoNotificationRepository,
      prefsRepo as MongoNotificationPreferencesRepository,
      logsRepo as MongoDeliveryLogRepository,
      contactLookup as ContactLookup,
      new ConsoleEmailSender(),
      new FakeSmsNotifier(),
      new FakeWhatsAppNotifier(),
      new FakePushNotifier()
    );

    subscriber = new NotificationEventSubscriber(service);
    subscriber.register(eventBus);
  });

  describe('SLA Benchmark: New Lead Reaches Owner in Under 10 Seconds', () => {
    it('dispatches lead notification and completes delivery logging in under 10 seconds (SLA target)', async () => {
      const startTime = Date.now();

      await eventBus.publish({
        eventId: 'evt-lead-1',
        type: 'lead.created',
        version: '1.0.0',
        tenantId: 'tenant-1',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-1',
        aggregateVersion: 1,
        payload: {
          leadId: 'lead-999',
          cardId: 'card-1',
          ownerPersonId: 'person-1',
          sourceTag: 'expo-2026',
        },
      });

      const elapsedMs = Date.now() - startTime;

      expect(elapsedMs).toBeLessThan(10000); // 10s strict SLA
      expect(dispatchedNotifications.length).toBe(1);
      expect(dispatchedNotifications[0].category).toBe('lead');
      expect(dispatchedNotifications[0].recipientPersonId).toBe('person-1');
      expect(dispatchedNotifications[0].actionUrl).toContain('lead-999');
      expect(loggedDeliveries.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Event Subscriptions Coverage', () => {
    it('subscribes to card.saved_milestone and notifies card owner', async () => {
      await eventBus.publish({
        eventId: 'evt-m1',
        type: 'card.saved_milestone',
        version: '1.0.0',
        tenantId: 'tenant-1',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-2',
        aggregateVersion: 1,
        payload: {
          cardId: 'card-123',
          seatId: 'seat-123',
          ownerPersonId: 'person-1',
          milestoneCount: 50,
          occurredAt: new Date().toISOString(),
        },
      });

      const notif = dispatchedNotifications.find((n) => n.data?.cardId === 'card-123');
      expect(notif).toBeDefined();
      expect(notif.title).toContain('50 contacts saved');
      expect(notif.actionUrl).toContain('card-123');
    });

    it('subscribes to nfc.order_status_changed and notifies customer admin', async () => {
      await eventBus.publish({
        eventId: 'evt-nfc-1',
        type: 'nfc.order_status_changed',
        version: '1.0.0',
        tenantId: 'tenant-1',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-3',
        aggregateVersion: 1,
        payload: {
          tenantId: 'tenant-1',
          orderId: 'order-123',
          orderNumber: 'OB-NFC-2026-00042',
          status: 'dispatched',
          recipientPersonId: 'person-1',
          trackingNumber: 'AWB987654',
          occurredAt: new Date().toISOString(),
        },
      });

      const notif = dispatchedNotifications.find((n) => n.data?.orderNumber === 'OB-NFC-2026-00042');
      expect(notif).toBeDefined();
      expect(notif.title).toContain('OB-NFC-2026-00042');
      expect(notif.body).toContain('dispatched');
      expect(notif.actionUrl).toBe('/dashboard/nfc');
    });

    it('subscribes to billing.invoice_created and notifies company admin', async () => {
      await eventBus.publish({
        eventId: 'evt-inv-1',
        type: 'billing.invoice_created',
        version: '1.0.0',
        tenantId: 'tenant-1',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-4',
        aggregateVersion: 1,
        payload: {
          tenantId: 'tenant-1',
          invoiceId: 'inv-123',
          invoiceNumber: 'OB/2627/00100',
          amountRupees: '1,178',
          recipientPersonId: 'person-1',
          occurredAt: new Date().toISOString(),
        },
      });

      const notif = dispatchedNotifications.find((n) => n.data?.invoiceNumber === 'OB/2627/00100');
      expect(notif).toBeDefined();
      expect(notif.title).toContain('OB/2627/00100');
      expect(notif.body).toContain('1,178');
      expect(notif.actionUrl).toBe('/dashboard/billing');
    });

    it('subscribes to security.alert and broadcasts immediately', async () => {
      await eventBus.publish({
        eventId: 'evt-sec-1',
        type: 'security.alert',
        version: '1.0.0',
        tenantId: 'tenant-1',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-5',
        aggregateVersion: 1,
        payload: {
          tenantId: 'tenant-1',
          recipientPersonId: 'person-1',
          deviceOrLocation: 'Chrome on Linux (Frankfurt)',
          occurredAt: new Date().toISOString(),
        },
      });

      const notif = dispatchedNotifications.find((n) => n.category === 'security');
      expect(notif).toBeDefined();
      expect(notif.title).toContain('Security Alert');
      expect(notif.body).toContain('Frankfurt');
      expect(notif.actionUrl).toBe('/settings/security');
    });
  });
});
