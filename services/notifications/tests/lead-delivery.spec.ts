import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { InMemoryEventBus, EmailSender, EmailMessage } from '@onebridge/shared';
import { NotificationEventSubscriber } from '../src/application/notification-event-subscriber.js';
import { NotificationsService } from '../src/application/notifications.service.js';
import { DeliveryLog, FakePushNotifier, FakeSmsNotifier, WhatsAppNotifier } from '../src/domain/channels.js';
import { FakeAdminLookup, FakeLeadLookup } from '../src/infrastructure/cards-lead.client.js';
import { NotificationProps } from '../src/domain/notification.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../src/infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../src/infrastructure/identity-contact.client.js';

const LEAD_NAME = 'Rahul Mehta';
const LEAD_PHONE_DIGITS = '9822099999';

describe('Phase 6 task 02: a new lead reaches its holder on WhatsApp and email', () => {
  let bus: InMemoryEventBus;
  let inApp: NotificationProps[];
  let logs: DeliveryLog[];
  let emails: EmailMessage[];
  let whatsApp: { calls: Array<{ phone: string; template: string; params: Record<string, unknown> }>; failTimes: number; alwaysFail: boolean };
  let leadLookup: FakeLeadLookup;
  let adminLookup: FakeAdminLookup;
  let quiet: { enabled: boolean; start: string; end: string; timezone: string };
  let prefs: { channels: Record<string, Record<string, boolean>>; locale: 'en' | 'hi' };
  let emailFails: boolean;
  let consoleLines: string[];
  const scheduled: Array<{ fn: () => void; delayMs: number }> = [];

  beforeEach(() => {
    inApp = [];
    logs = [];
    emails = [];
    scheduled.length = 0;
    consoleLines = [];
    emailFails = false;
    quiet = { enabled: false, start: '22:00', end: '07:00', timezone: 'Asia/Kolkata' };
    whatsApp = { calls: [], failTimes: 0, alwaysFail: false };
    prefs = { channels: { lead: { in_app: true, email: true, sms: true, whatsapp: true, push: true } }, locale: 'en' };
    vi.spyOn(console, 'info').mockImplementation((m: unknown) => void consoleLines.push(String(m)));
    vi.spyOn(console, 'warn').mockImplementation((m: unknown) => void consoleLines.push(String(m)));

    const notifRepo = { insertOne: vi.fn(async (d: NotificationProps) => void inApp.push(d)) };
    const prefsRepo = {
      findByPerson: vi.fn(async () => ({
        tenantId: 't1',
        recipientPersonId: 'owner-1',
        channels: prefs.channels,
        quietHours: quiet,
        locale: prefs.locale,
      })),
      savePreferences: vi.fn(),
    };
    const logsRepo = { logDelivery: vi.fn(async (l: DeliveryLog) => void logs.push({ ...l })) };
    const contacts = { getContacts: vi.fn(async () => ({ phone: `+91${LEAD_PHONE_DIGITS.slice(0, 0)}9000000001`, email: 'owner@acme.test' })) };
    const emailSender: EmailSender = {
      send: async (m: EmailMessage) => {
        if (emailFails) throw new Error('smtp down');
        emails.push(m);
      },
    } as EmailSender;
    const wa: WhatsAppNotifier = {
      send: async (phone, template, params) => {
        whatsApp.calls.push({ phone, template, params });
        if (whatsApp.alwaysFail) throw new Error('provider 500');
        if (whatsApp.calls.length <= whatsApp.failTimes) throw new Error('provider 500');
        return true;
      },
    };
    const service = new NotificationsService(
      notifRepo as unknown as MongoNotificationRepository,
      prefsRepo as unknown as MongoNotificationPreferencesRepository,
      logsRepo as unknown as MongoDeliveryLogRepository,
      contacts as unknown as ContactLookup,
      emailSender,
      new FakeSmsNotifier(),
      wa,
      new FakePushNotifier(),
      'https://app.example',
      new Set(),
      (fn, delayMs) => void scheduled.push({ fn, delayMs }),
      [30_000, 120_000, 600_000]
    );
    leadLookup = new FakeLeadLookup();
    leadLookup.set({ leadId: 'L1', cardId: 'C1', ownerPersonId: 'owner-1', name: LEAD_NAME, company: 'Mehta Builders', note: 'Need 20 tonnes of TMT bars' });
    adminLookup = new FakeAdminLookup();
    adminLookup.set('t1', ['owner-1']);
    bus = new InMemoryEventBus();
    new NotificationEventSubscriber(service, undefined, undefined, undefined, leadLookup, adminLookup).register(bus);
  });
  afterEach(() => vi.restoreAllMocks());

  const publish = () =>
    bus.publish({
      eventId: 'e1',
      type: 'lead.created',
      version: '1.0.0',
      tenantId: 't1',
      occurredAt: new Date().toISOString(),
      correlationId: 'c1',
      aggregateVersion: 1,
      payload: { leadId: 'L1', cardId: 'C1', ownerSeatId: 'seat-1', source: 'shareback' },
    });

  it('sends the WhatsApp template, the email and the in-app alert to the card holder, with a link to the lead', async () => {
    await publish();
    expect(whatsApp.calls).toHaveLength(1);
    expect(whatsApp.calls[0].template).toBe('new_lead');
    expect(whatsApp.calls[0].params).toMatchObject({ name: LEAD_NAME, company: 'Mehta Builders', message: 'Need 20 tonnes of TMT bars', link: 'https://app.example/leads/L1' });
    expect(emails).toHaveLength(1);
    expect(emails[0].to).toBe('owner@acme.test');
    expect(emails[0].text).toContain('https://app.example/leads/L1');
    expect(emails[0].text).not.toContain(LEAD_NAME);
    expect(inApp[0].actionUrl).toBe('/leads/L1');
    expect(logs.filter((l) => l.channel === 'whatsapp').map((l) => l.status)).toEqual(['sent']);
  });

  it('writes the email in Hindi when the person uses Hindi', async () => {
    prefs.locale = 'hi';
    await publish();
    expect(emails[0].subject).toBe('OneBridge पर आपके लिए एक नया लीड');
  });

  it('still sends the email when WhatsApp fails, records the failure, and retries at most 3 times with back-off', async () => {
    whatsApp.alwaysFail = true;
    await publish();
    expect(emails).toHaveLength(1);
    expect(whatsApp.calls).toHaveLength(1);
    expect(scheduled.map((s) => s.delayMs)).toEqual([30_000]);

    for (let i = 0; i < 5 && scheduled.length; i++) {
      const next = scheduled.shift()!;
      next.fn();
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(whatsApp.calls).toHaveLength(4); // first try plus 3 retries, never more
    const wa = logs.filter((l) => l.channel === 'whatsapp');
    expect(wa.map((l) => l.status)).toEqual(['retry_pending', 'retry_pending', 'retry_pending', 'failed']);
    expect(wa.at(-1)?.error).toContain('provider 500');
  });

  it('stops retrying as soon as one retry works', async () => {
    whatsApp.failTimes = 1;
    await publish();
    scheduled.shift()!.fn();
    await new Promise((r) => setTimeout(r, 5));
    expect(whatsApp.calls).toHaveLength(2);
    expect(scheduled).toHaveLength(0);
    expect(logs.filter((l) => l.channel === 'whatsapp').map((l) => l.status)).toEqual(['retry_pending', 'sent']);
  });

  it('respects a person who turned WhatsApp lead alerts off (email and in-app stay)', async () => {
    prefs.channels.lead.whatsapp = false;
    await publish();
    expect(whatsApp.calls).toHaveLength(0);
    expect(emails).toHaveLength(1);
    expect(inApp).toHaveLength(1);
  });

  it('keeps the visitor’s name, phone and message out of logs and delivery records', async () => {
    whatsApp.alwaysFail = true;
    emailFails = true;
    await publish();
    const everything = JSON.stringify({ logs, consoleLines, inApp });
    expect(everything).not.toContain(LEAD_NAME);
    expect(everything).not.toContain('TMT bars');
    expect(everything).not.toContain(LEAD_PHONE_DIGITS);
  });

  it('logs how long delivery took, without personal data', async () => {
    await publish();
    const timing = consoleLines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((j) => j?.event === 'alert_delivery_time');
    expect(timing.map((t) => t.channel).sort()).toEqual(['email', 'whatsapp']);
    expect(timing.every((t) => typeof t.durationMs === 'number' && t.durationMs < 60_000)).toBe(true);
  });

  describe('follow-up reminders and the morning summary', () => {
    const publishDue = () =>
      bus.publish({
        eventId: 'e2',
        type: 'lead.follow_up_due',
        version: '1.0.0',
        tenantId: 't1',
        occurredAt: new Date().toISOString(),
        correlationId: 'c2',
        aggregateVersion: 1,
        payload: { leadId: 'L1', cardId: 'C1', followUpAt: new Date().toISOString() },
      });
    const publishSummary = () =>
      bus.publish({
        eventId: 'e3',
        type: 'lead.daily_summary',
        version: '1.0.0',
        tenantId: 't1',
        occurredAt: new Date().toISOString(),
        correlationId: 'c3',
        aggregateVersion: 1,
        payload: { date: '2026-10-24', newYesterday: 6, dueToday: 3 },
      });

    it('sends the follow_up_reminder WhatsApp template and an email when a follow-up is due', async () => {
      await publishDue();
      expect(whatsApp.calls).toHaveLength(1);
      expect(whatsApp.calls[0].template).toBe('follow_up_reminder');
      expect(whatsApp.calls[0].params).toMatchObject({ name: LEAD_NAME, link: 'https://app.example/leads/L1' });
      expect(emails).toHaveLength(1);
      expect(emails[0].subject).toBe('Time to follow up with a lead');
      expect(emails[0].text).not.toContain(LEAD_NAME);
      expect(inApp[0].category).toBe('lead_reminder');
      expect(inApp[0].body).not.toContain(LEAD_NAME);
    });

    it('follows the person’s settings for reminders, and falls back to their lead settings', async () => {
      prefs.channels.lead_reminder = { in_app: true, email: true, sms: false, whatsapp: false, push: false };
      await publishDue();
      expect(whatsApp.calls).toHaveLength(0);
      expect(emails).toHaveLength(1);
    });

    it('holds the WhatsApp reminder during the person’s quiet hours and still emails', async () => {
      quiet = { enabled: true, start: '00:00', end: '23:59', timezone: 'Asia/Kolkata' };
      await publishDue();
      expect(whatsApp.calls).toHaveLength(0);
      expect(logs.some((l) => l.channel === 'whatsapp' && l.status === 'suppressed_quiet_hours')).toBe(true);
      expect(emails).toHaveLength(1);
    });

    it('does nothing when nobody holds the card', async () => {
      leadLookup.set({ leadId: 'L1', cardId: 'C1', name: LEAD_NAME });
      await publishDue();
      expect(whatsApp.calls).toHaveLength(0);
      expect(emails).toHaveLength(0);
    });

    it('does not send the morning summary until the person turns it on', async () => {
      await publishSummary();
      expect(emails).toHaveLength(0);
      expect(inApp).toHaveLength(0);
    });

    it('sends the morning summary with counts to owners and admins who turned it on', async () => {
      prefs.channels.lead_summary = { in_app: true, email: true, sms: false, whatsapp: false, push: false };
      await publishSummary();
      expect(emails).toHaveLength(1);
      expect(emails[0].subject).toBe('Your leads this morning');
      expect(emails[0].text).toContain('6 new leads yesterday, 3 follow-ups due today');
      expect(inApp[0].body).toBe('6 new leads yesterday, 3 follow-ups due today');
      expect(whatsApp.calls).toHaveLength(0);
    });

    it('sends the summary to nobody when the company has no admins', async () => {
      prefs.channels.lead_summary = { in_app: true, email: true, sms: false, whatsapp: false, push: false };
      adminLookup.set('t1', []);
      await publishSummary();
      expect(emails).toHaveLength(0);
    });
  });
});
