import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeDailySessionHash,
  RawAnalyticsEventDoc,
  DailyRollupDoc,
} from '../src/domain/analytics-event.js';
import {
  AnalyticsStore,
  RollupIncrement,
  AnalyticsSummaryResult,
  TimeseriesPointResult,
  LeaderboardEntryResult,
} from '../src/domain/analytics-store.interface.js';
import {
  AnalyticsIngestionService,
} from '../src/application/analytics-ingestion.service.js';
import { AnalyticsIngestionController } from '../src/presentation/analytics-ingestion.controller.js';
import { InMemoryEventBus } from '@onebridge/shared';

class FakeAnalyticsStore implements AnalyticsStore {
  public rawEvents: RawAnalyticsEventDoc[] = [];
  public rollups: Map<string, DailyRollupDoc> = new Map();

  async recordEvents(tenantId: string, events: RawAnalyticsEventDoc[]): Promise<void> {
    for (const e of events) {
      this.rawEvents.push({ ...e, tenantId });
    }
  }

  async updateDailyRollups(tenantId: string, increments: RollupIncrement[]): Promise<void> {
    for (const inc of increments) {
      const key = `${tenantId}_${inc.cardId}_${inc.date}`;
      const existing = this.rollups.get(key) || {
        id: key,
        tenantId,
        cardId: inc.cardId,
        date: inc.date,
        views: 0,
        uniqueVisitors: 0,
        saves: 0,
        leads: 0,
        shares: 0,
        qrScans: 0,
        nfcTaps: 0,
        sourceCounts: {},
        updatedAt: new Date(),
      };

      existing.views += inc.views || 0;
      existing.uniqueVisitors += inc.uniqueVisitors || 0;
      existing.saves += inc.saves || 0;
      existing.leads += inc.leads || 0;
      existing.shares += inc.shares || 0;
      existing.qrScans += inc.qrScans || 0;
      existing.nfcTaps += inc.nfcTaps || 0;

      if (inc.sourceTag) {
        existing.sourceCounts[inc.sourceTag] =
          (existing.sourceCounts[inc.sourceTag] || 0) + 1;
      }

      this.rollups.set(key, existing);
    }
  }

  async hasSessionVisited(
    tenantId: string,
    cardId: string,
    date: string,
    sessionHash: string
  ): Promise<boolean> {
    return this.rawEvents.some(
      (e) =>
        e.tenantId === tenantId &&
        e.cardId === cardId &&
        e.sessionHash === sessionHash &&
        e.eventType === 'card_viewed' &&
        e.occurredAt.toISOString().slice(0, 10) === date
    );
  }

  async getSummary(): Promise<AnalyticsSummaryResult> {
    return {
      totalViews: 0,
      uniqueVisitors: 0,
      contactSaves: 0,
      leadsGenerated: 0,
      shares: 0,
      sourceBreakdown: { qr: 0, nfc: 0, direct: 0, social: 0 },
    };
  }

  async getTimeseries(): Promise<TimeseriesPointResult[]> {
    return [];
  }

  async getLeaderboard(): Promise<LeaderboardEntryResult[]> {
    return [];
  }

  async purgeRawEventsBefore(olderThan: Date): Promise<number> {
    const prev = this.rawEvents.length;
    this.rawEvents = this.rawEvents.filter((e) => e.createdAt >= olderThan);
    return prev - this.rawEvents.length;
  }
}

describe('Analytics Ingestion Engine', () => {
  const salt = 'test_salt_secret';
  let store: FakeAnalyticsStore;
  let eventBus: InMemoryEventBus;
  let service: AnalyticsIngestionService;

  beforeEach(() => {
    store = new FakeAnalyticsStore();
    eventBus = new InMemoryEventBus();
    service = new AnalyticsIngestionService(store, salt, eventBus);
  });

  describe('Session Hashing', () => {
    it('produces deterministic 64-char hex hashes without personal data', () => {
      const h1 = computeDailySessionHash('192.168.1.1', 'Mozilla/5.0 Chrome', '2026-10-31', salt);
      const h2 = computeDailySessionHash('192.168.1.1', 'Mozilla/5.0 Chrome', '2026-10-31', salt);
      expect(h1).toHaveLength(64);
      expect(h1).toBe(h2);
      expect(h1).not.toContain('192.168.1.1');
    });

    it('rotates across different days', () => {
      const day1 = computeDailySessionHash('192.168.1.1', 'Mozilla/5.0 Chrome', '2026-10-31', salt);
      const day2 = computeDailySessionHash('192.168.1.1', 'Mozilla/5.0 Chrome', '2026-11-01', salt);
      expect(day1).not.toBe(day2);
    });
  });

  describe('Bot Filtering', () => {
    it('drops automated crawler bots without ingesting', async () => {
      const botUas = [
        'Googlebot/2.1 (+http://www.google.com/bot.html)',
        'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
        'HeadlessChrome/118.0.0.0',
        'curl/7.68.0',
        'python-requests/2.28.1',
      ];

      for (const ua of botUas) {
        const result = await service.ingestBatch(
          [
            {
              cardId: 'card-1',
              tenantId: 'tenant-1',
              eventType: 'card_viewed',
            },
          ],
          '1.2.3.4',
          ua
        );
        expect(result).toEqual({ ingested: 0, failed: 0 });
      }

      expect(store.rawEvents).toHaveLength(0);
      expect(store.rollups.size).toBe(0);
    });
  });

  describe('Batch Ingestion & Rollup Aggregation', () => {
    it('ingests valid card views and tracks unique visitors', async () => {
      const ip = '10.0.0.1';
      const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';

      // First view from this visitor today
      const res1 = await service.ingestBatch(
        [
          {
            cardId: 'card-123',
            tenantId: 'tenant-abc',
            eventType: 'card_viewed',
            sourceTag: 'qr',
            occurredAt: '2026-10-31T10:00:00.000Z',
          },
        ],
        ip,
        ua
      );

      expect(res1).toEqual({ ingested: 1, failed: 0 });
      expect(store.rawEvents).toHaveLength(1);

      const rollupKey = 'tenant-abc_card-123_2026-10-31';
      const rollup1 = store.rollups.get(rollupKey);
      expect(rollup1).toBeDefined();
      expect(rollup1?.views).toBe(1);
      expect(rollup1?.uniqueVisitors).toBe(1);
      expect(rollup1?.qrScans).toBe(0);
      expect(rollup1?.sourceCounts['qr']).toBe(1);

      // Second view from same visitor on same day
      const res2 = await service.ingestBatch(
        [
          {
            cardId: 'card-123',
            tenantId: 'tenant-abc',
            eventType: 'card_viewed',
            sourceTag: 'qr',
            occurredAt: '2026-10-31T11:00:00.000Z',
          },
        ],
        ip,
        ua
      );

      expect(res2).toEqual({ ingested: 1, failed: 0 });
      expect(store.rawEvents).toHaveLength(2);

      const rollup2 = store.rollups.get(rollupKey);
      expect(rollup2?.views).toBe(2);
      expect(rollup2?.uniqueVisitors).toBe(1); // unique visitors does not increment
    });

    it('correctly increments saves, leads, shares, and scans', async () => {
      const res = await service.ingestBatch(
        [
          {
            cardId: 'c1',
            tenantId: 't1',
            eventType: 'qr_scanned',
            occurredAt: '2026-10-31T09:00:00Z',
          },
          {
            cardId: 'c1',
            tenantId: 't1',
            eventType: 'nfc_tapped',
            occurredAt: '2026-10-31T09:05:00Z',
          },
          {
            cardId: 'c1',
            tenantId: 't1',
            eventType: 'contact_saved',
            occurredAt: '2026-10-31T09:10:00Z',
          },
          {
            cardId: 'c1',
            tenantId: 't1',
            eventType: 'shareback_submitted',
            occurredAt: '2026-10-31T09:15:00Z',
          },
        ],
        '10.0.0.2',
        'Mozilla/5.0 Safari'
      );

      expect(res).toEqual({ ingested: 4, failed: 0 });

      const rollup = store.rollups.get('t1_c1_2026-10-31');
      expect(rollup?.qrScans).toBe(1);
      expect(rollup?.nfcTaps).toBe(1);
      expect(rollup?.saves).toBe(1);
      expect(rollup?.leads).toBe(1);
    });

    it('handles events missing tenantId by using fallbackTenantId', async () => {
      const res = await service.ingestBatch(
        [
          {
            cardId: 'c2',
            eventType: 'contact_saved',
            occurredAt: '2026-10-31T12:00:00Z',
          },
        ],
        '10.0.0.3',
        'Mozilla/5.0',
        'tenant-fallback'
      );

      expect(res).toEqual({ ingested: 1, failed: 0 });
      expect(store.rawEvents[0].tenantId).toBe('tenant-fallback');
    });

    it('increments failed count when tenantId or cardId is absent', async () => {
      const res = await service.ingestBatch(
        [
          {
            cardId: '',
            tenantId: 't1',
            eventType: 'card_viewed',
          },
          {
            cardId: 'c1',
            eventType: 'card_viewed',
            // no tenantId and no fallback
          },
        ],
        '10.0.0.4',
        'Mozilla/5.0'
      );

      expect(res).toEqual({ ingested: 0, failed: 2 });
    });
  });

  describe('AnalyticsIngestionController', () => {
    it('successfully processes HTTP requests with forwarded headers', async () => {
      const controller = new AnalyticsIngestionController(service);
      const mockReq = {
        headers: {
          'x-forwarded-for': '203.0.113.195, 70.41.3.18',
          'user-agent': 'Mozilla/5.0 Android',
          'x-tenant-id': 'tenant-header',
        },
      } as any;

      const result = await controller.ingestEvents(
        {
          events: [
            {
              cardId: 'c-header',
              eventType: 'card_viewed',
              occurredAt: '2026-10-31T15:00:00Z',
            },
          ],
        },
        mockReq
      );

      expect(result).toEqual({ ingested: 1, failed: 0 });
      expect(store.rawEvents[0].tenantId).toBe('tenant-header');
    });
  });
});
