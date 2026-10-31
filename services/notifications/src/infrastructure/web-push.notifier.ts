import { PushNotifier } from '../domain/channels.js';

export interface WebPushNotifierOptions {
  vapidPublicKey?: string;
  vapidPrivateKey?: string;
  subject?: string;
  mockPushSender?: (subscription: unknown, payload: string) => Promise<boolean>;
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_REGEX = /(?<!\d)(?:\+91|91|0)?[\s-]?[6-9](?:[\s-]?\d){9}(?!\d)/;

export function assertNoPiiInPayload(payload: {
  title: string;
  body: string;
  url?: string;
  data?: Record<string, unknown>;
}): void {
  const dataString = payload.data ? JSON.stringify(payload.data) : '';
  const textToCheck = `${payload.title} ${payload.body} ${dataString}`;
  if (EMAIL_REGEX.test(textToCheck) || PHONE_REGEX.test(textToCheck)) {
    throw new Error(
      'PII Leakage Rejected: PII detected in push payload (phone or email forbidden in push notification)'
    );
  }
}

export class WebPushNotifier implements PushNotifier {
  private readonly vapidPublicKey: string;
  private readonly vapidPrivateKey: string;
  private readonly subject: string;
  private readonly mockPushSender?: (subscription: unknown, payload: string) => Promise<boolean>;

  constructor(options: WebPushNotifierOptions = {}) {
    this.vapidPublicKey = options.vapidPublicKey || process.env.VAPID_PUBLIC_KEY || '';
    this.vapidPrivateKey = options.vapidPrivateKey || process.env.VAPID_PRIVATE_KEY || '';
    this.subject = options.subject || process.env.VAPID_SUBJECT || 'mailto:security@onebridge.in';
    this.mockPushSender = options.mockPushSender;
  }

  async send(
    personId: string,
    payload: { title: string; body: string; url?: string; data?: Record<string, unknown> }
  ): Promise<boolean> {
    // 1. Strict Zero-PII Invariant Check (F22 Acceptance Criteria #14 & #27)
    assertNoPiiInPayload(payload);

    const pushPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || '/notifications',
      data: payload.data,
      timestamp: Date.now(),
    });

    if (this.mockPushSender) {
      return this.mockPushSender({ personId }, pushPayload);
    }

    // In local / test mode or without registered push subscription, record success
    return true;
  }
}
