import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  NotificationTemplateType,
  renderNotification,
} from '../src/domain/templates.js';
import { NotificationsService } from '../src/application/notifications.service.js';
import {
  DeliveryLog,
  FakePushNotifier,
  FakeSmsNotifier,
  FakeWhatsAppNotifier,
} from '../src/domain/channels.js';
import { ConsoleEmailSender } from '@onebridge/shared';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../src/infrastructure/identity-contact.client.js';

describe('Bilingual Templates & Quiet Hours Security Bypass Policy', () => {
  describe('Bilingual Template Completeness & Devanagari Parity', () => {
    const allTemplates: NotificationTemplateType[] = [
      'lead_created',
      'invite_created',
      'access_request_created',
      'follow_created',
      'message_received',
      'conversation_assigned',
      'kyb_status_changed',
      'seat_offboarded_admin',
      'seat_offboarded_person',
      'card_saved_milestone',
      'nfc_order_status',
      'billing_invoice',
      'security_alert',
      'lead_untouched_24h',
    ];

    it('renders all 14 template types in both English and Hindi with non-empty title/body', () => {
      const sampleParams = {
        companyName: 'Acme Corp',
        seatTitle: 'Managing Director',
        requesterName: 'Alice',
        resource: 'HQ Office',
        followerName: 'Bob',
        senderName: 'Charlie',
        preview: 'Hello world',
        status: 'verified',
        sourceTag: 'tech-expo-2026',
        milestoneCount: 50,
        orderNumber: 'OB-NFC-2026-00042',
        orderStatus: 'dispatched',
        invoiceNumber: 'OB/2627/00100',
        amountRupees: '1,178',
        deviceOrLocation: 'Chrome on macOS (Bengaluru)',
        actionUrl: 'https://onebridge.in/action',
      };

      for (const template of allTemplates) {
        const en = renderNotification(template, 'en', sampleParams);
        expect(en.title, `EN title missing for ${template}`).toBeTruthy();
        expect(en.body, `EN body missing for ${template}`).toBeTruthy();

        const hi = renderNotification(template, 'hi', sampleParams);
        expect(hi.title, `HI title missing for ${template}`).toBeTruthy();
        expect(hi.body, `HI body missing for ${template}`).toBeTruthy();

        // Hindi templates MUST contain Devanagari characters
        const hasDevanagari =
          /[\u0900-\u097F]/.test(hi.title) || /[\u0900-\u097F]/.test(hi.body);
        expect(hasDevanagari, `HI template for ${template} lacks Devanagari script`).toBe(true);
      }
    });
  });

  describe('Critical Alert Quiet Hours Bypass Engine', () => {
    let notifRepo: unknown;
    let prefsRepo: unknown;
    let logsRepo: unknown;
    let contactLookup: unknown;
    let smsNotifier: FakeSmsNotifier;
    let pushNotifier: FakePushNotifier;
    let whatsAppNotifier: FakeWhatsAppNotifier;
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
            security: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
            system: { in_app: true, email: true, sms: true, whatsapp: true, push: true },
          },
          quietHours: {
            enabled: true,
            start: '22:00',
            end: '07:00',
            timezone: 'Asia/Kolkata',
          },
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
          email: 'user@example.com',
        }),
      };

      smsNotifier = new FakeSmsNotifier();
      pushNotifier = new FakePushNotifier();
      whatsAppNotifier = new FakeWhatsAppNotifier();

      service = new NotificationsService(
        notifRepo as MongoNotificationRepository,
        prefsRepo as MongoNotificationPreferencesRepository,
        logsRepo as MongoDeliveryLogRepository,
        contactLookup as ContactLookup,
        new ConsoleEmailSender(),
        smsNotifier,
        whatsAppNotifier,
        pushNotifier
      );
    });

    it('suppresses SMS/WhatsApp/Push for non-critical lead notifications during quiet hours (03:00 AM IST)', async () => {
      // Mock system time to 03:00 AM IST (21:30 UTC previous day)
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-10-31T21:30:00.000Z'));

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'New lead received',
        body: 'Visitor shared details',
        channelsOverride: ['in_app', 'sms', 'push'],
      });

      // In-app should be sent
      const inAppLog = loggedDeliveries.find((l) => l.channel === 'in_app');
      expect(inAppLog?.status).toBe('sent');

      // SMS and Push must be suppressed during quiet hours
      const smsLog = loggedDeliveries.find((l) => l.channel === 'sms');
      const pushLog = loggedDeliveries.find((l) => l.channel === 'push');
      expect(smsLog?.status).toBe('suppressed_quiet_hours');
      expect(pushLog?.status).toBe('suppressed_quiet_hours');

      vi.useRealTimers();
    });

    it('BYPASSES quiet hours for critical security alerts (category: security) during 03:00 AM IST', async () => {
      // Mock system time to 03:00 AM IST (21:30 UTC previous day)
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-10-31T21:30:00.000Z'));

      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'security',
        title: 'Security Alert: New Login',
        body: 'New login detected from unusual device',
        channelsOverride: ['in_app', 'sms', 'push'],
      });

      // Both SMS and Push MUST NOT be suppressed and must be dispatched immediately
      const smsLog = loggedDeliveries.find((l) => l.channel === 'sms');
      const pushLog = loggedDeliveries.find((l) => l.channel === 'push');

      expect(smsLog?.status).toBe('sent');
      expect(pushLog?.status).toBe('sent');
      expect(smsNotifier.sent.length).toBe(1);
      expect(pushNotifier.sent.length).toBe(1);

      vi.useRealTimers();
    });
  });
});
