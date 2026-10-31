import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  TenantContext,
  TenantIsolationError,
  MongoConnectionHandle,
  connectMongo,
} from '@onebridge/shared';
import { MongoAnalyticsStore } from '../src/infrastructure/mongo-analytics-store.js';
import { RawAnalyticsEventDoc } from '../src/domain/analytics-event.js';

describe('F23 Analytics Cross-Tenant Isolation Verification Suite', () => {
  let mongoServer: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let store: MongoAnalyticsStore;

  const TENANT_A = 'tenant-alpha-001';
  const TENANT_B = 'tenant-bravo-002';

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    handle = await connectMongo(mongoServer.getUri(), 'test_analytics_isolation');
    store = new MongoAnalyticsStore(handle);
    await store.createIndexes();
  });

  afterAll(async () => {
    await handle.close();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await db.collection('analytics_events').deleteMany({});
    await db.collection('analytics_daily_rollups').deleteMany({});
  });

  describe('1. Rollup Isolation', () => {
    it('strictly isolates daily rollups and summaries between tenants', async () => {
      // Record rollups for Tenant A
      await store.updateDailyRollups(TENANT_A, [
        {
          cardId: 'card-a1',
          date: '2026-10-31',
          views: 100,
          uniqueVisitors: 80,
          saves: 40,
          leads: 10,
          shares: 5,
          qrScans: 90,
          nfcTaps: 10,
          sourceTag: 'qr',
        },
      ]);

      // Record rollups for Tenant B
      await store.updateDailyRollups(TENANT_B, [
        {
          cardId: 'card-b1',
          date: '2026-10-31',
          views: 5,
          uniqueVisitors: 4,
          saves: 1,
          leads: 0,
          shares: 0,
          qrScans: 0,
          nfcTaps: 5,
          sourceTag: 'nfc',
        },
      ]);

      // Query Tenant A summary
      const summaryA = await store.getSummary(TENANT_A, undefined, '2026-10-01', '2026-10-31');
      expect(summaryA.totalViews).toBe(100);
      expect(summaryA.uniqueVisitors).toBe(80);
      expect(summaryA.contactSaves).toBe(40);
      expect(summaryA.leadsGenerated).toBe(10);
      expect(summaryA.sourceBreakdown.qr).toBe(1);
      expect(summaryA.sourceBreakdown.nfc).toBe(0);

      // Query Tenant B summary
      const summaryB = await store.getSummary(TENANT_B, undefined, '2026-10-01', '2026-10-31');
      expect(summaryB.totalViews).toBe(5);
      expect(summaryB.uniqueVisitors).toBe(4);
      expect(summaryB.contactSaves).toBe(1);
      expect(summaryB.leadsGenerated).toBe(0);
      expect(summaryB.sourceBreakdown.qr).toBe(0);
      expect(summaryB.sourceBreakdown.nfc).toBe(1);
    });

    it('strictly isolates timeseries points', async () => {
      await store.updateDailyRollups(TENANT_A, [
        {
          cardId: 'card-a1',
          date: '2026-10-30',
          views: 50,
          saves: 20,
          leads: 5,
        },
      ]);

      await store.updateDailyRollups(TENANT_B, [
        {
          cardId: 'card-b1',
          date: '2026-10-30',
          views: 8,
          saves: 2,
          leads: 1,
        },
      ]);

      const tsA = await store.getTimeseries(TENANT_A, undefined, '2026-10-01', '2026-10-31');
      expect(tsA).toHaveLength(1);
      expect(tsA[0].views).toBe(50);

      const tsB = await store.getTimeseries(TENANT_B, undefined, '2026-10-01', '2026-10-31');
      expect(tsB).toHaveLength(1);
      expect(tsB[0].views).toBe(8);
    });

    it('strictly isolates leaderboard rankings', async () => {
      await store.updateDailyRollups(TENANT_A, [
        { cardId: 'card-a-top', date: '2026-10-31', views: 500, saves: 100, leads: 50 },
      ]);
      await store.updateDailyRollups(TENANT_B, [
        { cardId: 'card-b-top', date: '2026-10-31', views: 999, saves: 300, leads: 100 },
      ]);

      const lbA = await store.getLeaderboard(TENANT_A, undefined, 10, '2026-10-01', '2026-10-31');
      expect(lbA).toHaveLength(1);
      expect(lbA[0].cardId).toBe('card-a-top');
      expect(lbA[0].views).toBe(500);

      const lbB = await store.getLeaderboard(TENANT_B, undefined, 10, '2026-10-01', '2026-10-31');
      expect(lbB).toHaveLength(1);
      expect(lbB[0].cardId).toBe('card-b-top');
      expect(lbB[0].views).toBe(999);
    });
  });

  describe('2. Raw Events & Tampering Prevention', () => {
    it('rejects recording events with mismatched tenantId', async () => {
      const maliciousEvent: RawAnalyticsEventDoc = {
        id: 'event-evil',
        tenantId: TENANT_B, // Mismatched tenant
        cardId: 'card-a1',
        eventType: 'card_viewed',
        sourceTag: 'direct',
        sessionHash: 'hash123',
        occurredAt: new Date(),
        createdAt: new Date(),
      };

      await expect(
        store.recordEvents(TENANT_A, [maliciousEvent])
      ).rejects.toThrow(TenantIsolationError);
    });

    it('isolates session visit deduplication per tenant', async () => {
      const date = '2026-10-31';
      const sessionHash = 'same_hash_different_tenant';

      await store.recordEvents(TENANT_A, [
        {
          id: 'ev-1',
          tenantId: TENANT_A,
          cardId: 'card-1',
          eventType: 'card_viewed',
          sourceTag: 'direct',
          sessionHash,
          occurredAt: new Date('2026-10-31T10:00:00Z'),
          createdAt: new Date(),
        },
      ]);

      const visitedA = await store.hasSessionVisited(TENANT_A, 'card-1', date, sessionHash);
      expect(visitedA).toBe(true);

      const visitedB = await store.hasSessionVisited(TENANT_B, 'card-1', date, sessionHash);
      expect(visitedB).toBe(false);
    });
  });
});
