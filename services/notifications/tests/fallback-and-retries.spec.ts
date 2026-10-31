import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailSender } from '@onebridge/shared';
import { NotificationsService } from '../src/application/notifications.service.js';
import { calculateNextRetry, DeliveryLog, SmsNotifier, WhatsAppNotifier, PushNotifier } from '../src/domain/channels.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../src/infrastructure/identity-contact.client.js';

describe('Sequential Fallback Routing & Delivery Retry Worker', () => {
  let notifRepo: unknown;
  let prefsRepo: unknown;
  let logsRepo: unknown;
  let contactLookup: unknown;
  let emailSender: unknown;
  let smsNotifier: unknown;
  let whatsAppNotifier: unknown;
  let pushNotifier: unknown;
  let service: NotificationsService;

  const loggedDeliveries: DeliveryLog[] = [];

  beforeEach(() => {
    loggedDeliveries.length = 0;

    notifRepo = {
      insertOne: vi.fn().mockResolvedValue({}),
    };
    prefsRepo = {
      findByPerson: vi.fn().mockResolvedValue({
        tenantId: 'tenant-1',
        recipientPersonId: 'person-1',
        channels: {
          lead: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
          system: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
        },
        quietHours: { enabled: false, start: '22:00', end: '07:00', timezone: 'Asia/Kolkata' },
        locale: 'en',
      }),
      savePreferences: vi.fn().mockResolvedValue(undefined),
    };
    logsRepo = {
      logDelivery: vi.fn().mockImplementation((log) => {
        loggedDeliveries.push({ ...log });
        return Promise.resolve();
      }),
      findPendingRetries: vi.fn().mockResolvedValue([
        {
          id: 'log-1',
          tenantId: 'tenant-1',
          notificationId: 'notif-1',
          channel: 'sms',
          status: 'retry_pending',
          attempts: 1,
          nextAttemptAt: '2026-10-31T10:00:00.000Z',
        },
      ]),
      updateDelivery: vi.fn().mockResolvedValue(undefined),
      findRecentDeliveries: vi.fn().mockResolvedValue({
        items: [],
        total: 0,
      }),
      findDeliveryStats: vi.fn().mockResolvedValue({
        sent: 42,
        failed: 3,
        retryPending: 1,
        suppressedQuietHours: 0,
      }),
    };
    contactLookup = {
      getContacts: vi.fn().mockResolvedValue({
        phone: '+919876543210',
        email: 'person@example.com',
      }),
    };
    emailSender = {
      send: vi.fn().mockResolvedValue(undefined),
    };
    smsNotifier = {
      send: vi.fn().mockResolvedValue(true),
    };
    whatsAppNotifier = {
      send: vi.fn().mockResolvedValue(true),
    };
    pushNotifier = {
      send: vi.fn().mockResolvedValue(true),
    };

    service = new NotificationsService(
      notifRepo as MongoNotificationRepository,
      prefsRepo as MongoNotificationPreferencesRepository,
      logsRepo as MongoDeliveryLogRepository,
      contactLookup as ContactLookup,
      emailSender as EmailSender,
      smsNotifier as SmsNotifier,
      whatsAppNotifier as WhatsAppNotifier,
      pushNotifier as PushNotifier
    );
  });

  describe('Sequential Fallback Chain: Push → WhatsApp → SMS → Email', () => {
    it('executes push first; when push succeeds, does NOT invoke fallbacks', async () => {
      pushNotifier.send.mockResolvedValue(true);

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'New Lead',
        body: 'Details shared',
        channelsOverride: ['in_app', 'push', 'whatsapp', 'sms', 'email'],
      });

      expect(pushNotifier.send).toHaveBeenCalledTimes(1);
      expect(whatsAppNotifier.send).not.toHaveBeenCalled();
      expect(smsNotifier.send).not.toHaveBeenCalled();
      expect(emailSender.send).not.toHaveBeenCalled();

      const pushLog = loggedDeliveries.find((l) => l.channel === 'push');
      expect(pushLog?.status).toBe('sent');
    });

    it('falls back to WhatsApp when push fails', async () => {
      pushNotifier.send.mockResolvedValue(false); // Push fails
      whatsAppNotifier.send.mockResolvedValue(true); // WhatsApp succeeds

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'New Lead',
        body: 'Details shared',
        channelsOverride: ['in_app', 'push', 'whatsapp', 'sms', 'email'],
      });

      expect(pushNotifier.send).toHaveBeenCalledTimes(1);
      expect(whatsAppNotifier.send).toHaveBeenCalledTimes(1);
      expect(smsNotifier.send).not.toHaveBeenCalled();
      expect(emailSender.send).not.toHaveBeenCalled();

      const pushLog = loggedDeliveries.find((l) => l.channel === 'push');
      const waLog = loggedDeliveries.find((l) => l.channel === 'whatsapp');
      expect(pushLog?.status).toBe('retry_pending');
      expect(waLog?.status).toBe('sent');
    });

    it('falls back to SMS when both push and WhatsApp fail', async () => {
      pushNotifier.send.mockResolvedValue(false);
      whatsAppNotifier.send.mockRejectedValue(new Error('WhatsApp unavailable'));
      smsNotifier.send.mockResolvedValue(true); // SMS succeeds

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'New Lead',
        body: 'Details shared',
        channelsOverride: ['in_app', 'push', 'whatsapp', 'sms', 'email'],
      });

      expect(pushNotifier.send).toHaveBeenCalledTimes(1);
      expect(whatsAppNotifier.send).toHaveBeenCalledTimes(1);
      expect(smsNotifier.send).toHaveBeenCalledTimes(1);
      expect(emailSender.send).not.toHaveBeenCalled();

      const smsLog = loggedDeliveries.find((l) => l.channel === 'sms');
      expect(smsLog?.status).toBe('sent');
    });

    it('falls back to Email when push, WhatsApp, and SMS all fail', async () => {
      pushNotifier.send.mockResolvedValue(false);
      whatsAppNotifier.send.mockRejectedValue(new Error('WhatsApp unavailable'));
      smsNotifier.send.mockRejectedValue(new Error('SMS gateway timeout'));
      emailSender.send.mockResolvedValue(undefined);

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'New Lead',
        body: 'Details shared',
        channelsOverride: ['in_app', 'push', 'whatsapp', 'sms', 'email'],
      });

      expect(pushNotifier.send).toHaveBeenCalledTimes(1);
      expect(whatsAppNotifier.send).toHaveBeenCalledTimes(1);
      expect(smsNotifier.send).toHaveBeenCalledTimes(1);
      expect(emailSender.send).toHaveBeenCalledTimes(1);

      const emailLog = loggedDeliveries.find((l) => l.channel === 'email');
      expect(emailLog?.status).toBe('sent');
    });
  });

  describe('Exponential Backoff Calculation & Retry Processing', () => {
    it('calculates backoff delays: 1m, 5m, 30m, 2h, then permanent fail', () => {
      const now = new Date('2026-10-31T12:00:00Z');

      const r0 = calculateNextRetry(0, now);
      expect(r0.status).toBe('retry_pending');
      expect(r0.nextAttemptAt).toBe(new Date('2026-10-31T12:01:00Z').toISOString()); // +60s

      const r1 = calculateNextRetry(1, now);
      expect(r1.status).toBe('retry_pending');
      expect(r1.nextAttemptAt).toBe(new Date('2026-10-31T12:05:00Z').toISOString()); // +300s

      const r2 = calculateNextRetry(2, now);
      expect(r2.status).toBe('retry_pending');
      expect(r2.nextAttemptAt).toBe(new Date('2026-10-31T12:30:00Z').toISOString()); // +1800s

      const r3 = calculateNextRetry(3, now);
      expect(r3.status).toBe('retry_pending');
      expect(r3.nextAttemptAt).toBe(new Date('2026-10-31T14:00:00Z').toISOString()); // +7200s

      const r4 = calculateNextRetry(4, now);
      expect(r4.status).toBe('failed');
      expect(r4.nextAttemptAt).toBeUndefined();
    });

    it('retryPendingDeliveries scans eligible logs and updates next attempt schedule', async () => {
      const count = await service.retryPendingDeliveries('tenant-1');
      expect(count).toBe(1);
      expect(logsRepo.updateDelivery).toHaveBeenCalledWith(
        'log-1',
        expect.objectContaining({
          status: 'retry_pending',
          attempts: 2,
        })
      );
    });

    it('exposes delivery stats and delivery logs query on service', async () => {
      const stats = await service.getDeliveryStats('tenant-1');
      expect(stats.sent).toBe(42);
      expect(stats.failed).toBe(3);

      const logs = await service.listDeliveries('tenant-1', { status: 'sent' });
      expect(logsRepo.findRecentDeliveries).toHaveBeenCalledWith({ status: 'sent' }, {});
      expect(logs.items).toEqual([]);
    });
  });
});
