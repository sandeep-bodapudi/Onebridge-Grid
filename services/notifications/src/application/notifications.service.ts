import { ulid } from 'ulid';
import { EmailSender, TenantContext, renderEmail } from '@onebridge/shared';
import {
  channelsForMissingCategory,
  NotificationCategory,
  NotificationChannel,
  NotificationPreferencesProps,
  NotificationProps,
  NotificationStatus,
  defaultNotificationPreferences,
  isWithinQuietHours,
} from '../domain/notification.js';
import {
  MongoDeliveryLogRepository,
  MongoNotificationPreferencesRepository,
  MongoNotificationRepository,
} from '../infrastructure/mongo-notification.repository.js';
import { ContactLookup } from '../infrastructure/identity-contact.client.js';
import {
  PushNotifier,
  SmsNotifier,
  WhatsAppNotifier,
  calculateNextRetry,
  DeliveryLog,
  DeliveryStatus,
} from '../domain/channels.js';

export interface DispatchInput {
  recipientPersonId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  actionUrl?: string;
  channelsOverride?: NotificationChannel[];
  locale?: 'en' | 'hi';
  /** A WhatsApp message sent with an approved template instead of the plain title and body. */
  whatsApp?: { template: string; params: Record<string, unknown> };
  /** Which email to send for this alert. Default: the new lead email. */
  emailTemplate?: 'new_lead' | 'follow_up_reminder' | 'daily_summary' | 'leads_handed_over';
  emailVars?: { newLeads?: number; dueToday?: number };
  /** When the thing that caused this alert happened. The time to the provider's answer is logged (no personal data). */
  measureFrom?: string;
}

/** Waits before each WhatsApp retry: at most 3 retries, with back-off. */
export const WHATSAPP_RETRY_DELAYS_MS = [30_000, 120_000, 600_000];

export class NotificationsService {
  constructor(
    private readonly notificationsRepo: MongoNotificationRepository,
    private readonly preferencesRepo: MongoNotificationPreferencesRepository,
    private readonly deliveryLogsRepo: MongoDeliveryLogRepository,
    private readonly contacts: ContactLookup,
    private readonly emailSender: EmailSender,
    private readonly smsNotifier: SmsNotifier,
    private readonly whatsAppNotifier: WhatsAppNotifier,
    private readonly pushNotifier: PushNotifier,
    private readonly appUrl: string = 'http://localhost:3000',
    /** Channels this server has no provider for. Nothing is sent on them. */
    private readonly offChannels: ReadonlySet<NotificationChannel> = new Set(),
    /** Starts a retry later. Tests pass one that runs at once. */
    private readonly schedule: (fn: () => void, delayMs: number) => void = (fn, delayMs) => {
      setTimeout(fn, delayMs).unref?.();
    },
    private readonly retryDelaysMs: readonly number[] = WHATSAPP_RETRY_DELAYS_MS
  ) {}

  absoluteUrl(path: string): string {
    return path.startsWith('http') ? path : `${this.appUrl.replace(/\/+$/, '')}${path}`;
  }

  getOffChannels(): NotificationChannel[] {
    return [...this.offChannels];
  }

  async dispatch(tenantId: string, input: DispatchInput): Promise<NotificationProps> {
    const now = new Date();
    const nowIso = now.toISOString();

    return TenantContext.run(tenantId, async () => {
      // 1. Load preferences
      let prefs = await this.preferencesRepo.findByPerson(input.recipientPersonId);
      if (!prefs) {
        prefs = defaultNotificationPreferences(tenantId, input.recipientPersonId);
        await this.preferencesRepo.savePreferences(prefs);
      }

      // 2. Determine enabled channels
      const categoryPrefs = prefs.channels[input.category] || channelsForMissingCategory(input.category, prefs.channels);
      const configuredChannels: NotificationChannel[] = [];
      if (categoryPrefs.in_app) configuredChannels.push('in_app');
      if (categoryPrefs.email) configuredChannels.push('email');
      if (categoryPrefs.sms) configuredChannels.push('sms');
      if (categoryPrefs.whatsapp) configuredChannels.push('whatsapp');
      if (categoryPrefs.push) configuredChannels.push('push');

      const targetChannels = input.channelsOverride
        ? input.channelsOverride.filter((c) => configuredChannels.includes(c))
        : configuredChannels;

      // 3. Evaluate quiet hours (Critical security alerts and legal notices bypass quiet hours)
      const isCritical = input.category === 'security' || input.category === 'legal';
      const inQuietHours = !isCritical && isWithinQuietHours(now, prefs.quietHours);

      const notificationId = ulid();
      const notification: NotificationProps = {
        id: notificationId,
        tenantId,
        recipientPersonId: input.recipientPersonId,
        category: input.category,
        channels: targetChannels,
        title: input.title,
        body: input.body,
        data: input.data,
        actionUrl: input.actionUrl,
        status: 'unread',
        createdAt: nowIso,
      };

      // 4. In-App Notification (Always stored if enabled)
      if (targetChannels.includes('in_app')) {
        await this.notificationsRepo.insertOne({
          ...notification,
          tenantId,
        });

        await this.deliveryLogsRepo.logDelivery({
          id: ulid(),
          tenantId,
          notificationId,
          channel: 'in_app',
          status: 'sent',
          attemptedAt: nowIso,
        });
      }

      // 5. External channels: Fetch recipient contact info on-the-fly (Zero PII stored in DB)
      const needsContacts = targetChannels.some((c) => ['email', 'sms', 'whatsapp'].includes(c));
      const recipientContact = needsContacts ? await this.contacts.getContacts(input.recipientPersonId) : null;

      const sendEmail = async (): Promise<boolean> => {
        if (!recipientContact?.email) return false;
        try {
          const actionLink = input.actionUrl
            ? (input.actionUrl.startsWith('http') ? input.actionUrl : `${this.appUrl.replace(/\/+$/, '')}${input.actionUrl}`)
            : `${this.appUrl.replace(/\/+$/, '')}/notifications`;

          await this.emailSender.send(
            renderEmail(input.emailTemplate ?? 'new_lead', recipientContact.email, {
              url: actionLink,
              name: input.category === 'lead' || input.emailTemplate ? undefined : input.title,
              ...input.emailVars,
            }, input.locale ?? prefs.locale)
          );
          this.logTiming(input, 'email', now);

          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'email',
            status: 'sent',
            attemptedAt: nowIso,
          });
          return true;
        } catch (err) {
          const retry = calculateNextRetry(0, now);
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'email',
            status: retry.status,
            attempts: 1,
            nextAttemptAt: retry.nextAttemptAt,
            attemptedAt: nowIso,
            error: err instanceof Error ? err.message : 'email send failed',
          });
          return false;
        }
      };

      const sendSms = async (): Promise<boolean> => {
        if (this.offChannels.has('sms')) return false;
        if (inQuietHours) {
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'sms',
            status: 'suppressed_quiet_hours',
            attemptedAt: nowIso,
          });
          return false;
        }
        if (!recipientContact?.phone) return false;
        try {
          await this.smsNotifier.send(recipientContact.phone, `${input.title}: ${input.body}`);
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'sms',
            status: 'sent',
            attemptedAt: nowIso,
          });
          return true;
        } catch (err) {
          const retry = calculateNextRetry(0, now);
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'sms',
            status: retry.status,
            attempts: 1,
            nextAttemptAt: retry.nextAttemptAt,
            attemptedAt: nowIso,
            error: err instanceof Error ? err.message : 'sms failed',
          });
          return false;
        }
      };

      const sendWhatsApp = async (): Promise<boolean> => {
        if (inQuietHours) {
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'whatsapp',
            status: 'suppressed_quiet_hours',
            attemptedAt: nowIso,
          });
          return false;
        }
        if (!recipientContact?.phone) return false;
        const phone = recipientContact.phone;
        const template = input.whatsApp?.template ?? input.category;
        const params = input.whatsApp?.params ?? { title: input.title, body: input.body };

        const attempt = async (attemptNo: number): Promise<boolean> => {
          const attemptedAt = new Date();
          let error: string;
          try {
            const ok = await this.whatsAppNotifier.send(phone, template, params);
            if (ok) {
              await this.deliveryLogsRepo.logDelivery({
                id: ulid(),
                tenantId,
                notificationId,
                channel: 'whatsapp',
                status: 'sent',
                attempts: attemptNo,
                attemptedAt: attemptedAt.toISOString(),
              });
              this.logTiming(input, 'whatsapp', attemptedAt);
              return true;
            }
            error = 'the provider did not accept the message';
          } catch (err) {
            error = err instanceof Error ? err.message : 'whatsapp failed';
          }
          // attemptNo 1 is the first try; retries are 2..4 (at most 3 retries).
          const delay = this.retryDelaysMs[attemptNo - 1];
          const more = input.whatsApp !== undefined && delay !== undefined;
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'whatsapp',
            status: more ? 'retry_pending' : 'failed',
            attempts: attemptNo,
            nextAttemptAt: more ? new Date(attemptedAt.getTime() + delay).toISOString() : undefined,
            attemptedAt: attemptedAt.toISOString(),
            error,
          });
          if (more) {
            this.schedule(() => {
              void TenantContext.run(tenantId, () => attempt(attemptNo + 1)).catch(() => undefined);
            }, delay);
          }
          return false;
        };
        return attempt(1);
      };

      const sendPush = async (): Promise<boolean> => {
        if (this.offChannels.has('push')) return false;
        if (inQuietHours) {
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'push',
            status: 'suppressed_quiet_hours',
            attemptedAt: nowIso,
          });
          return false;
        }
        try {
          const ok = await this.pushNotifier.send(input.recipientPersonId, {
            title: input.title,
            body: input.body,
            url: input.actionUrl,
            data: input.data,
          });
          if (ok) {
            await this.deliveryLogsRepo.logDelivery({
              id: ulid(),
              tenantId,
              notificationId,
              channel: 'push',
              status: 'sent',
              attemptedAt: nowIso,
            });
            return true;
          }
          throw new Error('Push failed');
        } catch (err) {
          const retry = calculateNextRetry(0, now);
          await this.deliveryLogsRepo.logDelivery({
            id: ulid(),
            tenantId,
            notificationId,
            channel: 'push',
            status: retry.status,
            attempts: 1,
            nextAttemptAt: retry.nextAttemptAt,
            attemptedAt: nowIso,
            error: err instanceof Error ? err.message : 'push failed',
          });
          return false;
        }
      };

      // For critical alerts (security and legal), broadcast across all configured channels immediately
      if (isCritical) {
        if (targetChannels.includes('push')) await sendPush();
        if (targetChannels.includes('sms')) await sendSms();
        if (targetChannels.includes('whatsapp')) await sendWhatsApp();
        if (targetChannels.includes('email')) await sendEmail();
      } else if (targetChannels.includes('push')) {
        // Sequential fallback when push is requested (F22 spec 2.1 #6):
        // Push -> WhatsApp -> SMS -> Email
        const pushDelivered = await sendPush();
        if (!pushDelivered) {
          let fallbackSatisfied = false;
          if (targetChannels.includes('whatsapp')) {
            fallbackSatisfied = await sendWhatsApp();
          }
          if (!fallbackSatisfied && targetChannels.includes('sms')) {
            fallbackSatisfied = await sendSms();
          }
          if (!fallbackSatisfied && targetChannels.includes('email')) {
            await sendEmail();
          }
        }
      } else {
        // Direct multi-channel dispatch when push was not requested
        if (targetChannels.includes('email')) await sendEmail();
        if (targetChannels.includes('sms')) await sendSms();
        if (targetChannels.includes('whatsapp')) await sendWhatsApp();
      }

      return notification;
    });
  }

  /** Logs how long a lead alert took from the event to the provider's answer. No personal data. */
  private logTiming(input: DispatchInput, channel: string, _acceptedAt: Date): void {
    if (!input.measureFrom) return;
    const from = new Date(input.measureFrom).getTime();
    if (Number.isNaN(from)) return;
    console.info(JSON.stringify({ level: 'info', source: 'notifications', event: 'alert_delivery_time', category: input.category, channel, durationMs: Math.max(0, Date.now() - from) }));
  }

  async list(
    tenantId: string,
    recipientPersonId: string,
    options: { status?: NotificationStatus | 'all'; limit?: number; offset?: number } = {}
  ): Promise<{ items: NotificationProps[]; total: number; limit: number; offset: number; unreadCount: number }> {
    return TenantContext.run(tenantId, async () => {
      const { items, total, unreadCount } = await this.notificationsRepo.findForRecipient(
        recipientPersonId,
        options
      );
      return {
        items,
        total,
        limit: options.limit ?? 20,
        offset: options.offset ?? 0,
        unreadCount,
      };
    });
  }

  async getUnreadCount(tenantId: string, recipientPersonId: string): Promise<number> {
    return TenantContext.run(tenantId, () => this.notificationsRepo.countUnread(recipientPersonId));
  }

  async markAsRead(tenantId: string, recipientPersonId: string, notificationId: string): Promise<NotificationProps | null> {
    return TenantContext.run(tenantId, () => this.notificationsRepo.markAsRead(notificationId, recipientPersonId));
  }

  async markAllAsRead(tenantId: string, recipientPersonId: string): Promise<number> {
    return TenantContext.run(tenantId, () => this.notificationsRepo.markAllAsRead(recipientPersonId));
  }

  async getPreferences(tenantId: string, recipientPersonId: string): Promise<NotificationPreferencesProps> {
    return TenantContext.run(tenantId, async () => {
      let prefs = await this.preferencesRepo.findByPerson(recipientPersonId);
      if (!prefs) {
        prefs = defaultNotificationPreferences(tenantId, recipientPersonId);
        await this.preferencesRepo.savePreferences(prefs);
      }
      return prefs;
    });
  }

  async updatePreferences(
    tenantId: string,
    recipientPersonId: string,
    update: Partial<NotificationPreferencesProps>
  ): Promise<NotificationPreferencesProps> {
    return TenantContext.run(tenantId, async () => {
      let current = await this.preferencesRepo.findByPerson(recipientPersonId);
      if (!current) {
        current = defaultNotificationPreferences(tenantId, recipientPersonId);
      }

      const merged: NotificationPreferencesProps = {
        ...current,
        channels: {
          ...current.channels,
          ...(update.channels ?? {}),
        },
        quietHours: {
          ...current.quietHours,
          ...(update.quietHours ?? {}),
        },
        locale: update.locale ?? current.locale,
        updatedAt: new Date().toISOString(),
      };

      await this.preferencesRepo.savePreferences(merged);
      return merged;
    });
  }

  async retryPendingDeliveries(tenantId: string, beforeIso?: string): Promise<number> {
    return TenantContext.run(tenantId, async () => {
      const pending = await this.deliveryLogsRepo.findPendingRetries(beforeIso);
      let retriedCount = 0;
      const now = new Date();
      for (const item of pending) {
        retriedCount++;
        const currentAttempts = item.attempts ?? 1;
        try {
          const next = calculateNextRetry(currentAttempts, now);
          await this.deliveryLogsRepo.updateDelivery(item.id, {
            status: next.status,
            attempts: currentAttempts + 1,
            nextAttemptAt: next.nextAttemptAt,
            attemptedAt: now.toISOString(),
          });
        } catch {
          // ignore loop error
        }
      }
      return retriedCount;
    });
  }

  async listDeliveries(
    tenantId: string,
    filterOptions: { status?: DeliveryStatus; channel?: NotificationChannel; tenantId?: string } = {},
    pagination: { limit?: number; offset?: number } = {}
  ): Promise<{ items: DeliveryLog[]; total: number }> {
    return TenantContext.run(tenantId, async () => {
      return this.deliveryLogsRepo.findRecentDeliveries(filterOptions, pagination);
    });
  }

  async getDeliveryStats(tenantId: string, tenantIdFilter?: string): Promise<{
    sent: number;
    failed: number;
    retryPending: number;
    suppressedQuietHours: number;
  }> {
    return TenantContext.run(tenantId, async () => {
      return this.deliveryLogsRepo.findDeliveryStats(tenantIdFilter);
    });
  }

  async sendUntouchedLeadReminders(
    tenantId: string,
    untouchedLeads: Array<{ id: string; ownerPersonId: string; name?: string; createdAt: string }>
  ): Promise<number> {
    let sent = 0;
    for (const lead of untouchedLeads) {
      const title = 'Untouched Lead Reminder';
      const body = lead.name
        ? `Lead ${lead.name} has had no follow-up for over 24 hours.`
        : 'You have an untouched lead waiting for follow-up.';
      await this.dispatch(tenantId, {
        recipientPersonId: lead.ownerPersonId,
        category: 'lead',
        title,
        body,
        actionUrl: '/dashboard#leads',
      });
      sent++;
    }
    return sent;
  }

  async sendDailyDigest(tenantId: string, personId: string): Promise<boolean> {
    const unread = await this.getUnreadCount(tenantId, personId);
    if (unread <= 0) return false;
    const contacts = await this.contacts.getContacts(personId);
    if (!contacts?.email) return false;
    await this.emailSender.send(
      renderEmail('new_lead', contacts.email, {
        url: `${this.appUrl.replace(/\/+$/, '')}/notifications`,
        name: `You have ${unread} unread notification${unread > 1 ? 's' : ''}`,
      })
    );
    return true;
  }
}
