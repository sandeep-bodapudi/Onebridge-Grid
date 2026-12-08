import crypto from 'node:crypto';
import { isBotUserAgent, PublishableEventBus } from '@onebridge/shared';
import {
  AnalyticsEventType,
  RawAnalyticsEventDoc,
  computeDailySessionHash,
} from '../domain/analytics-event.js';
import {
  AnalyticsStore,
  RollupIncrement,
} from '../domain/analytics-store.interface.js';

export interface IngestAnalyticsEventInput {
  eventType: AnalyticsEventType;
  cardId: string;
  tenantId?: string;
  sourceTag?: string;
  city?: string;
  deviceType?: string;
  occurredAt?: string | Date;
}

export interface IngestEventsResult {
  ingested: number;
  failed: number;
}

/**
 * How a visit arrived. Only views, scans and taps have a channel. The tag comes
 * from an anonymous visitor and becomes a database field name, so it is limited
 * to the known channels.
 */
function channelOf(eventType: string, tag?: string): string | undefined {
  if (eventType === 'qr_scanned') return 'qr';
  if (eventType === 'nfc_tapped') return 'nfc';
  if (eventType !== 'card_viewed') return undefined;
  return tag === 'qr' || tag === 'nfc' || tag === 'social' ? tag : 'direct';
}

export class AnalyticsIngestionService {
  constructor(
    private readonly store: AnalyticsStore,
    private readonly salt: string,
    private readonly eventBus?: PublishableEventBus
  ) {}

  async ingestBatch(
    events: IngestAnalyticsEventInput[],
    clientIp: string,
    userAgent: string,
    fallbackTenantId?: string
  ): Promise<IngestEventsResult> {
    if (isBotUserAgent(userAgent)) {
      return { ingested: 0, failed: 0 };
    }

    if (!Array.isArray(events) || events.length === 0) {
      return { ingested: 0, failed: 0 };
    }

    const cappedEvents = events.slice(0, 100);
    const tenantEventsMap = new Map<string, RawAnalyticsEventDoc[]>();
    const tenantRollupsMap = new Map<string, Map<string, RollupIncrement>>();

    let ingested = 0;
    let failed = 0;

    for (const item of cappedEvents) {
      const tenantId = item.tenantId || fallbackTenantId;
      if (!tenantId || !item.cardId || !item.eventType) {
        failed++;
        continue;
      }

      const occurredAt = item.occurredAt ? new Date(item.occurredAt) : new Date();
      if (isNaN(occurredAt.getTime())) {
        failed++;
        continue;
      }

      const dateStr = occurredAt.toISOString().slice(0, 10);
      const sessionHash = computeDailySessionHash(clientIp, userAgent, dateStr, this.salt);
      const sourceTag = item.sourceTag || 'direct';
      const channel = channelOf(item.eventType, item.sourceTag);

      const rawDoc: RawAnalyticsEventDoc = {
        id: crypto.randomUUID(),
        tenantId,
        cardId: item.cardId,
        eventType: item.eventType,
        sourceTag,
        city: item.city,
        deviceType: item.deviceType,
        sessionHash,
        occurredAt,
        createdAt: new Date(),
      };

      if (!tenantEventsMap.has(tenantId)) {
        tenantEventsMap.set(tenantId, []);
      }
      tenantEventsMap.get(tenantId)!.push(rawDoc);

      if (!tenantRollupsMap.has(tenantId)) {
        tenantRollupsMap.set(tenantId, new Map());
      }
      const rollupsForTenant = tenantRollupsMap.get(tenantId)!;
      const rollupKey = `${item.cardId}:${dateStr}:${channel ?? ''}`;

      if (!rollupsForTenant.has(rollupKey)) {
        rollupsForTenant.set(rollupKey, {
          cardId: item.cardId,
          date: dateStr,
          views: 0,
          uniqueVisitors: 0,
          saves: 0,
          leads: 0,
          shares: 0,
          qrScans: 0,
          nfcTaps: 0,
          sourceTag: channel,
          sourceHits: 0,
        });
      }

      const inc = rollupsForTenant.get(rollupKey)!;
      if (channel) inc.sourceHits = (inc.sourceHits || 0) + 1;

      if (item.eventType === 'card_viewed') {
        inc.views = (inc.views || 0) + 1;
        const alreadyVisited = await this.store.hasSessionVisited(
          tenantId,
          item.cardId,
          dateStr,
          sessionHash
        );
        if (!alreadyVisited) {
          inc.uniqueVisitors = (inc.uniqueVisitors || 0) + 1;
        }
      } else if (item.eventType === 'contact_saved') {
        inc.saves = (inc.saves || 0) + 1;
      } else if (
        item.eventType === 'shareback_submitted' ||
        (item.eventType as string) === 'lead_submitted'
      ) {
        inc.leads = (inc.leads || 0) + 1;
      } else if (
        (item.eventType as string) === 'card_shared' ||
        item.eventType === 'link_clicked'
      ) {
        inc.shares = (inc.shares || 0) + 1;
      } else if (item.eventType === 'qr_scanned') {
        inc.qrScans = (inc.qrScans || 0) + 1;
      } else if (item.eventType === 'nfc_tapped') {
        inc.nfcTaps = (inc.nfcTaps || 0) + 1;
      }

      ingested++;
    }

    // Persist per tenant
    for (const [tenantId, rawDocs] of tenantEventsMap.entries()) {
      await this.store.recordEvents(tenantId, rawDocs);

      const rollupsForTenant = tenantRollupsMap.get(tenantId);
      if (rollupsForTenant && rollupsForTenant.size > 0) {
        await this.store.updateDailyRollups(
          tenantId,
          Array.from(rollupsForTenant.values())
        );
      }

      if (this.eventBus) {
        for (const doc of rawDocs) {
          try {
            await this.eventBus.publish({
              id: crypto.randomUUID(),
              type: 'analytics.event.recorded',
              timestamp: new Date().toISOString(),
              tenantId,
              correlationId: crypto.randomUUID(),
              source: 'analytics-service',
              schemaVersion: '1.0.0',
              data: {
                eventType: doc.eventType,
                cardId: doc.cardId,
                tenantId: doc.tenantId,
                sourceTag: doc.sourceTag,
                occurredAt: doc.occurredAt.toISOString(),
              },
            });
          } catch {
            // Non-blocking fire-and-forget
          }
        }
      }
    }

    return { ingested, failed };
  }
}
