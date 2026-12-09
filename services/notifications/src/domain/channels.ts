import { NotificationChannel } from './notification.js';

export type DeliveryStatus = 'sent' | 'failed' | 'suppressed_quiet_hours' | 'retry_pending';

export interface DeliveryLog {
  id: string;
  tenantId: string;
  notificationId: string;
  channel: NotificationChannel;
  provider?: string;
  providerId?: string;
  status: DeliveryStatus;
  attempts?: number;
  nextAttemptAt?: string;
  attemptedAt: string;
  error?: string;
}

export const RETRY_BACKOFF_SECONDS = [60, 300, 1800, 7200]; // 1m, 5m, 30m, 2h

export function calculateNextRetry(
  attemptCount: number,
  fromDate: Date = new Date()
): { nextAttemptAt?: string; status: DeliveryStatus } {
  if (attemptCount >= RETRY_BACKOFF_SECONDS.length) {
    return { status: 'failed' };
  }
  const delaySec = RETRY_BACKOFF_SECONDS[attemptCount];
  const nextAttemptAt = new Date(fromDate.getTime() + delaySec * 1000).toISOString();
  return { nextAttemptAt, status: 'retry_pending' };
}

export interface SmsNotifier {
  send(phone: string, text: string): Promise<boolean>;
}

export interface WhatsAppNotifier {
  send(phone: string, template: string, params: Record<string, unknown>): Promise<boolean>;
}

export interface PushNotifier {
  send(
    personId: string,
    payload: { title: string; body: string; url?: string; data?: Record<string, unknown> }
  ): Promise<boolean>;
}

export class FakeSmsNotifier implements SmsNotifier {
  public sent: Array<{ phoneMasked: string; text: string; timestamp: string }> = [];

  async send(phone: string, text: string): Promise<boolean> {
    const phoneMasked = phone.length > 4 ? `+91******${phone.slice(-4)}` : '******';
    this.sent.push({ phoneMasked, text, timestamp: new Date().toISOString() });
    return true;
  }
}

export class FakeWhatsAppNotifier implements WhatsAppNotifier {
  public sent: Array<{ phoneMasked: string; template: string; timestamp: string }> = [];

  async send(phone: string, template: string, _params: Record<string, unknown>): Promise<boolean> {
    const phoneMasked = phone.length > 4 ? `+91******${phone.slice(-4)}` : '******';
    this.sent.push({ phoneMasked, template, timestamp: new Date().toISOString() });
    console.info(JSON.stringify({ level: 'info', source: 'notifications', event: 'fake_whatsapp_sent', template, to: phoneMasked }));
    return true;
  }
}

export class FakePushNotifier implements PushNotifier {
  public sent: Array<{ personId: string; title: string; timestamp: string }> = [];

  async send(
    personId: string,
    payload: { title: string; body: string; url?: string; data?: Record<string, unknown> }
  ): Promise<boolean> {
    this.sent.push({ personId, title: payload.title, timestamp: new Date().toISOString() });
    return true;
  }
}
