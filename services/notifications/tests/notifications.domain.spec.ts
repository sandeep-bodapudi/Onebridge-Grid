import { describe, it, expect } from 'vitest';
import {
  defaultNotificationPreferences,
  isWithinQuietHours,
} from '../src/domain/notification.js';
import { renderNotification } from '../src/domain/templates.js';
import { calculateNextRetry } from '../src/domain/channels.js';

describe('Notification Domain & Templates', () => {
  it('should generate valid default preferences for a tenant and recipient', () => {
    const prefs = defaultNotificationPreferences('tenant-1', 'person-1');
    expect(prefs.tenantId).toBe('tenant-1');
    expect(prefs.recipientPersonId).toBe('person-1');
    expect(prefs.locale).toBe('en');
    expect(prefs.quietHours.enabled).toBe(true);
    expect(prefs.quietHours.start).toBe('22:00');
    expect(prefs.quietHours.end).toBe('07:00');
    expect(prefs.quietHours.timezone).toBe('Asia/Kolkata');
    expect(prefs.channels.lead.in_app).toBe(true);
    expect(prefs.channels.lead.email).toBe(true);
  });

  it('should accurately evaluate quiet hours overnight (22:00 to 07:00 IST)', () => {
    const quietConfig = {
      enabled: true,
      start: '22:00',
      end: '07:00',
      timezone: 'Asia/Kolkata',
    };

    // 23:30 IST is in quiet hours (UTC 18:00)
    const lateNightUtc = new Date('2026-10-28T18:00:00Z');
    expect(isWithinQuietHours(lateNightUtc, quietConfig)).toBe(true);

    // 04:00 IST is in quiet hours (UTC 22:30 previous day)
    const earlyMorningUtc = new Date('2026-10-28T22:30:00Z');
    expect(isWithinQuietHours(earlyMorningUtc, quietConfig)).toBe(true);

    // 14:00 IST is NOT in quiet hours (UTC 08:30)
    const afternoonUtc = new Date('2026-10-28T08:30:00Z');
    expect(isWithinQuietHours(afternoonUtc, quietConfig)).toBe(false);

    // Disabled quiet hours should always return false
    expect(isWithinQuietHours(lateNightUtc, { ...quietConfig, enabled: false })).toBe(false);
  });

  it('should render bilingual templates with 100% parity between EN and HI', () => {
    const templates = [
      'lead_created',
      'invite_created',
      'access_request_created',
      'follow_created',
      'message_received',
      'conversation_assigned',
      'kyb_status_changed',
      'seat_offboarded_admin',
      'seat_offboarded_person',
    ] as const;

    for (const t of templates) {
      const en = renderNotification(t, 'en', {
        companyName: 'Acme Corp',
        seatTitle: 'Lead Architect',
        requesterName: 'John Doe',
        resource: 'Sales Desk',
        followerName: 'Jane Smith',
        senderName: 'Alice',
        preview: 'Hi there!',
        status: 'verified',
        sourceTag: 'expo-2026',
      });
      const hi = renderNotification(t, 'hi', {
        companyName: 'Acme Corp',
        seatTitle: 'Lead Architect',
        requesterName: 'John Doe',
        resource: 'Sales Desk',
        followerName: 'Jane Smith',
        senderName: 'Alice',
        preview: 'Hi there!',
        status: 'verified',
        sourceTag: 'expo-2026',
      });

      expect(en.title).toBeTruthy();
      expect(en.body).toBeTruthy();
      expect(hi.title).toBeTruthy();
      expect(hi.body).toBeTruthy();
      // Hindi title should contain Devanagari characters
      expect(/[\u0900-\u097F]/.test(hi.title) || /[\u0900-\u097F]/.test(hi.body)).toBe(true);
    }
  });

  it('calculates exponential backoff retries: 1m, 5m, 30m, 2h, then failed', () => {
    const t0 = new Date('2026-10-29T10:00:00Z');

    // Attempt 0 failure -> 1 min retry
    const r0 = calculateNextRetry(0, t0);
    expect(r0.status).toBe('retry_pending');
    expect(r0.nextAttemptAt).toBe(new Date('2026-10-29T10:01:00Z').toISOString());

    // Attempt 1 failure -> 5 min retry
    const r1 = calculateNextRetry(1, t0);
    expect(r1.status).toBe('retry_pending');
    expect(r1.nextAttemptAt).toBe(new Date('2026-10-29T10:05:00Z').toISOString());

    // Attempt 2 failure -> 30 min retry
    const r2 = calculateNextRetry(2, t0);
    expect(r2.status).toBe('retry_pending');
    expect(r2.nextAttemptAt).toBe(new Date('2026-10-29T10:30:00Z').toISOString());

    // Attempt 3 failure -> 2h retry
    const r3 = calculateNextRetry(3, t0);
    expect(r3.status).toBe('retry_pending');
    expect(r3.nextAttemptAt).toBe(new Date('2026-10-29T12:00:00Z').toISOString());

    // Attempt 4 failure -> failed
    const r4 = calculateNextRetry(4, t0);
    expect(r4.status).toBe('failed');
    expect(r4.nextAttemptAt).toBeUndefined();
  });
});
