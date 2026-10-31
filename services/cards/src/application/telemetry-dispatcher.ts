import crypto from 'node:crypto';
import { PublishableEventBus } from '@onebridge/shared';

export interface TelemetryEvent {
  eventType:
    | 'card_viewed'
    | 'qr_scanned'
    | 'nfc_tapped'
    | 'contact_saved'
    | 'shareback_submitted';
  cardId: string;
  tenantId: string;
  sourceTag?: string;
  occurredAt?: string;
}

export interface TelemetryDispatcher {
  dispatch(
    event: TelemetryEvent,
    reqHeaders?: Record<string, string | string[] | undefined>
  ): void;
}

export class HttpTelemetryDispatcher implements TelemetryDispatcher {
  constructor(
    private readonly analyticsApiUrl: string,
    private readonly eventBus?: PublishableEventBus
  ) {}

  dispatch(
    event: TelemetryEvent,
    reqHeaders?: Record<string, string | string[] | undefined>
  ): void {
    const clientIp =
      (reqHeaders?.['cf-connecting-ip'] as string) ||
      (typeof reqHeaders?.['x-forwarded-for'] === 'string'
        ? reqHeaders['x-forwarded-for'].split(',')[0].trim()
        : undefined) ||
      '127.0.0.1';
    const userAgent = (reqHeaders?.['user-agent'] as string) || '';

    // Fire-and-forget POST to analytics service
    fetch(`${this.analyticsApiUrl.replace(/\/+$/, '')}/analytics/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': clientIp,
        'User-Agent': userAgent,
        'X-Tenant-Id': event.tenantId,
      },
      body: JSON.stringify({
        events: [
          {
            eventType: event.eventType,
            cardId: event.cardId,
            tenantId: event.tenantId,
            sourceTag: event.sourceTag,
            occurredAt: event.occurredAt || new Date().toISOString(),
          },
        ],
      }),
    }).catch(() => {
      // Non-blocking fire-and-forget: swallow error so public page render never fails
    });

    // Also publish to event bus if present
    if (this.eventBus) {
      this.eventBus
        .publish({
          id: crypto.randomUUID(),
          type: 'analytics.event.recorded',
          timestamp: new Date().toISOString(),
          tenantId: event.tenantId,
          correlationId: crypto.randomUUID(),
          source: 'cards-service',
          schemaVersion: '1.0.0',
          data: {
            eventType: event.eventType,
            cardId: event.cardId,
            tenantId: event.tenantId,
            sourceTag: event.sourceTag,
            occurredAt: event.occurredAt || new Date().toISOString(),
          },
        })
        .catch(() => {});
    }
  }
}

export class FakeTelemetryDispatcher implements TelemetryDispatcher {
  public dispatched: TelemetryEvent[] = [];

  dispatch(event: TelemetryEvent): void {
    this.dispatched.push(event);
  }
}
