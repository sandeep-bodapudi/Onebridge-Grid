import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailSender } from '@onebridge/shared';
import { assertNoPiiInPayload, WebPushNotifier } from '../src/infrastructure/web-push.notifier.js';
import { NotificationsService } from '../src/application/notifications.service.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../src/infrastructure/identity-contact.client.js';

describe('F22 Web Push Zero-PII Privacy Invariant Verification Suite', () => {
  describe('1. assertNoPiiInPayload Validator', () => {
    it('allows clean, non-PII notification payloads', () => {
      expect(() =>
        assertNoPiiInPayload({
          title: 'You have a new lead on OneBridge',
          body: 'Someone shared their details from your digital business card.',
          data: { actionUrl: '/dashboard#leads', notificationId: 'notif-123' },
        })
      ).not.toThrow();

      expect(() =>
        assertNoPiiInPayload({
          title: 'सुरक्षा चेतावनी: नया लॉगिन',
          body: 'आपके खाते में एक नया लॉगिन पहचाना गया।',
          data: { actionUrl: '/settings/security' },
        })
      ).not.toThrow();
    });

    it('rejects phone numbers in title or body', () => {
      // 10-digit Indian mobile
      expect(() =>
        assertNoPiiInPayload({
          title: 'New lead: Call 9876543210',
          body: 'Contact shared',
        })
      ).toThrow(/PII Leakage Rejected/i);

      // +91 format
      expect(() =>
        assertNoPiiInPayload({
          title: 'Lead received',
          body: 'Phone: +919876543210 shared their card',
        })
      ).toThrow(/PII Leakage Rejected/i);

      // Spaced Indian mobile
      expect(() =>
        assertNoPiiInPayload({
          title: 'New contact',
          body: 'Reach out to +91 98765 43210',
        })
      ).toThrow(/PII Leakage Rejected/i);
    });

    it('rejects email addresses in title or body', () => {
      expect(() =>
        assertNoPiiInPayload({
          title: 'Lead: rahul.sharma@example.com',
          body: 'Check your dashboard',
        })
      ).toThrow(/PII Leakage Rejected/i);

      expect(() =>
        assertNoPiiInPayload({
          title: 'Contact shared',
          body: 'Visitor email is admin@onebridge.in for follow-up',
        })
      ).toThrow(/PII Leakage Rejected/i);
    });

    it('rejects PII in custom payload data dictionary', () => {
      expect(() =>
        assertNoPiiInPayload({
          title: 'Clean title',
          body: 'Clean body',
          data: {
            visitorPhone: '+919876543210',
          },
        })
      ).toThrow(/PII Leakage Rejected/i);

      expect(() =>
        assertNoPiiInPayload({
          title: 'Clean title',
          body: 'Clean body',
          data: {
            visitorEmail: 'visitor@gmail.com',
          },
        })
      ).toThrow(/PII Leakage Rejected/i);
    });
  });

  describe('2. End-to-End Service Dispatch Zero-PII Enforcement', () => {
    interface SerializedPush {
      title: string;
      body: string;
      url?: string;
      data?: Record<string, unknown>;
      timestamp?: number;
    }
    const capturedPushPayloads: SerializedPush[] = [];
    let pushNotifier: WebPushNotifier;
    let service: NotificationsService;

    beforeEach(() => {
      capturedPushPayloads.length = 0;

      pushNotifier = new WebPushNotifier({
        vapidPublicKey: 'test-public-key',
        vapidPrivateKey: 'test-private-key',
        subject: 'mailto:ops@onebridge.in',
        mockPushSender: async (_subscription, payload) => {
          capturedPushPayloads.push(JSON.parse(payload) as SerializedPush);
          return true;
        },
      });

      const notifRepo = { insertOne: vi.fn().mockResolvedValue({}) } as unknown as MongoNotificationRepository;
      const prefsRepo = {
        findByPerson: vi.fn().mockResolvedValue({
          tenantId: 'tenant-1',
          recipientPersonId: 'person-1',
          channels: {
            lead: { in_app: true, email: false, sms: false, whatsapp: false, push: true },
          },
          quietHours: { enabled: false },
          locale: 'en',
        }),
      } as unknown as MongoNotificationPreferencesRepository;
      const deliveryLogsRepo = { logDelivery: vi.fn().mockResolvedValue({}) } as unknown as MongoDeliveryLogRepository;
      const contactLookup = {
        getContacts: vi.fn().mockResolvedValue({
          pushSubscription: {
            endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/gAAAAAB...',
            keys: { p256dh: 'BNc...', auth: 'tBH...' },
          },
        }),
      } as unknown as ContactLookup;

      service = new NotificationsService(
        notifRepo,
        prefsRepo,
        deliveryLogsRepo,
        contactLookup,
        { send: vi.fn() } as unknown as EmailSender,
        { send: vi.fn() },
        { send: vi.fn() },
        pushNotifier
      );
    });

    it('sanitizes lead notifications: push contains zero raw phone or email details', async () => {
      await service.dispatch('tenant-1', {
        recipientPersonId: 'person-1',
        category: 'lead',
        title: 'You have a new lead on OneBridge',
        body: 'Someone shared their details from your digital business card.',
        actionUrl: '/dashboard#leads',
        data: {
          leadId: 'lead-secure-123',
        },
      });

      expect(capturedPushPayloads).toHaveLength(1);
      const push = capturedPushPayloads[0];

      // Verifying clean payload
      expect(push.title).toBe('You have a new lead on OneBridge');
      expect(push.body).toBe('Someone shared their details from your digital business card.');
      expect(push.url).toBe('/dashboard#leads');

      // Strict Zero-PII Regex Verification across the entire serialized payload
      const jsonStr = JSON.stringify(push);
      expect(jsonStr).not.toMatch(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      expect(jsonStr).not.toMatch(/(?<!\d)(?:\+91[\s-]?)?[6789]\d{9}(?!\d)/);
    });
  });
});
