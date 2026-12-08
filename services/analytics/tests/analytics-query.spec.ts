import { describe, it, expect, beforeEach } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import {
  AnalyticsStore,
  RollupIncrement,
  AnalyticsSummaryResult,
  TimeseriesPointResult,
  LeaderboardEntryResult,
} from '../src/domain/analytics-store.interface.js';
import {
  AnalyticsQueryService,
  CallerContext,
  CardDirectory,
  calculateDateRange,
} from '../src/application/analytics-query.service.js';
import {
  RetentionCleaner,
  RETENTION_DAYS,
} from '../src/application/retention-cleaner.js';

class InMemoryAnalyticsStore implements AnalyticsStore {
  public rollups: Map<string, {
    tenantId: string;
    cardId: string;
    date: string;
    views: number;
    uniqueVisitors: number;
    saves: number;
    leads: number;
    shares: number;
    qrScans: number;
    nfcTaps: number;
    sourceCounts: Record<string, number>;
  }> = new Map();

  public purgedCount = 0;

  async recordEvents(): Promise<void> {}

  async updateDailyRollups(tenantId: string, increments: RollupIncrement[]): Promise<void> {
    for (const inc of increments) {
      const key = `${tenantId}_${inc.cardId}_${inc.date}`;
      const existing = this.rollups.get(key) || {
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

  async hasSessionVisited(): Promise<boolean> {
    return false;
  }

  async getSummary(
    tenantId: string,
    cardIds: string[] | undefined,
    startDate: string,
    endDate: string
  ): Promise<AnalyticsSummaryResult> {
    let totalViews = 0;
    let uniqueVisitors = 0;
    let contactSaves = 0;
    let leadsGenerated = 0;
    let shares = 0;
    const sourceBreakdown: Record<string, number> = { qr: 0, nfc: 0, direct: 0, social: 0 };

    for (const r of this.rollups.values()) {
      if (r.tenantId !== tenantId) continue;
      if (cardIds && cardIds.length > 0 && !cardIds.includes(r.cardId)) continue;
      if (r.date < startDate || r.date > endDate) continue;

      totalViews += r.views;
      uniqueVisitors += r.uniqueVisitors;
      contactSaves += r.saves;
      leadsGenerated += r.leads;
      shares += r.shares;
      for (const [s, c] of Object.entries(r.sourceCounts)) {
        sourceBreakdown[s] = (sourceBreakdown[s] || 0) + c;
      }
    }

    return {
      totalViews,
      uniqueVisitors,
      contactSaves,
      leadsGenerated,
      shares,
      sourceBreakdown: {
        qr: sourceBreakdown.qr || 0,
        nfc: sourceBreakdown.nfc || 0,
        direct: sourceBreakdown.direct || 0,
        social: sourceBreakdown.social || 0,
        ...sourceBreakdown,
      },
    };
  }

  async getTimeseries(
    tenantId: string,
    cardIds: string[] | undefined,
    startDate: string,
    endDate: string
  ): Promise<TimeseriesPointResult[]> {
    const map = new Map<string, { views: number; saves: number; leads: number }>();
    for (const r of this.rollups.values()) {
      if (r.tenantId !== tenantId) continue;
      if (cardIds && cardIds.length > 0 && !cardIds.includes(r.cardId)) continue;
      if (r.date < startDate || r.date > endDate) continue;

      const p = map.get(r.date) || { views: 0, saves: 0, leads: 0 };
      p.views += r.views;
      p.saves += r.saves;
      p.leads += r.leads;
      map.set(r.date, p);
    }

    return Array.from(map.entries()).map(([date, p]) => ({ date, ...p }));
  }

  async getLeaderboard(
    tenantId: string,
    cardIds: string[] | undefined,
    limit: number,
    startDate: string,
    endDate: string
  ): Promise<LeaderboardEntryResult[]> {
    const map = new Map<string, { views: number; saves: number; leads: number }>();
    for (const r of this.rollups.values()) {
      if (r.tenantId !== tenantId) continue;
      if (cardIds && cardIds.length > 0 && !cardIds.includes(r.cardId)) continue;
      if (r.date < startDate || r.date > endDate) continue;

      const p = map.get(r.cardId) || { views: 0, saves: 0, leads: 0 };
      p.views += r.views;
      p.saves += r.saves;
      p.leads += r.leads;
      map.set(r.cardId, p);
    }

    const list = Array.from(map.entries()).map(([cardId, p]) => ({ cardId, ...p }));
    list.sort((a, b) => b.views - a.views);
    return list.slice(0, limit);
  }

  async purgeRawEventsBefore(): Promise<number> {
    this.purgedCount += 42;
    return 42;
  }
}

class FakeCardDirectory implements CardDirectory {
  async listCards() {
    return [
      { cardId: 'card-emp-1', seatId: 'card-emp-1', personId: 'person-emp-1', branchId: 'branch-blr', personName: 'Employee One' },
      { cardId: 'card-emp-2', seatId: 'card-emp-2', personId: 'person-emp-2', branchId: 'branch-blr', personName: 'Employee Two' },
    ];
  }
}

describe('Analytics Query Service & Retention Cleaner', () => {
  let store: InMemoryAnalyticsStore;
  let directory: FakeCardDirectory;
  let queryService: AnalyticsQueryService;
  let cleaner: RetentionCleaner;
  const mockNow = new Date('2026-10-31T12:00:00.000Z');

  beforeEach(() => {
    store = new InMemoryAnalyticsStore();
    directory = new FakeCardDirectory();
    queryService = new AnalyticsQueryService(store, directory);
    cleaner = new RetentionCleaner(store);

    // Seed rollups for testing
    store.updateDailyRollups('tenant-1', [
      {
        cardId: 'card-emp-1',
        date: '2026-10-31',
        views: 10,
        uniqueVisitors: 8,
        saves: 5,
        leads: 2,
        shares: 1,
        sourceTag: 'qr',
      },
      {
        cardId: 'card-emp-1',
        date: '2026-10-30',
        views: 5,
        uniqueVisitors: 4,
        saves: 2,
        leads: 1,
        shares: 0,
        sourceTag: 'direct',
      },
      {
        cardId: 'card-emp-2',
        date: '2026-10-31',
        views: 20,
        uniqueVisitors: 15,
        saves: 10,
        leads: 4,
        shares: 2,
        sourceTag: 'nfc',
      },
    ]);
  });

  describe('Date Range Calculation', () => {
    it('calculates exact 7d, 30d, and 90d date lists', () => {
      const r7 = calculateDateRange('7d', mockNow);
      expect(r7.allDates).toHaveLength(7);
      expect(r7.startDate).toBe('2026-10-25');
      expect(r7.endDate).toBe('2026-10-31');

      const r30 = calculateDateRange('30d', mockNow);
      expect(r30.allDates).toHaveLength(30);

      const r90 = calculateDateRange('90d', mockNow);
      expect(r90.allDates).toHaveLength(90);
    });
  });

  describe('Admin Queries', () => {
    const adminCaller: CallerContext = {
      personId: 'admin-1',
      role: 'admin',
      tenantId: 'tenant-1',
    };

    it('returns tenant-wide summary across all cards in the period', async () => {
      const summary = await queryService.getSummary(adminCaller, '7d', undefined, undefined, mockNow);
      expect(summary.totalViews).toBe(35); // 10 + 5 + 20
      expect(summary.uniqueVisitors).toBe(27); // 8 + 4 + 15
      expect(summary.contactSaves).toBe(17); // 5 + 2 + 10
      expect(summary.leadsGenerated).toBe(7); // 2 + 1 + 4
      expect(summary.period).toBe('7d');
      expect(summary.sourceBreakdown.qr).toBe(1);
      expect(summary.sourceBreakdown.nfc).toBe(1);
      expect(summary.sourceBreakdown.direct).toBe(1);
    });

    it('returns continuous timeseries with zero-filled gaps', async () => {
      const res = await queryService.getTimeseries(adminCaller, '7d', undefined, undefined, mockNow);
      expect(res.points).toHaveLength(7);

      // Verify today has data
      const todayPoint = res.points.find((p) => p.date === '2026-10-31');
      expect(todayPoint?.views).toBe(30); // 10 + 20

      // Verify an earlier empty day is filled with 0s
      const emptyPoint = res.points.find((p) => p.date === '2026-10-28');
      expect(emptyPoint).toEqual({
        date: '2026-10-28',
        views: 0,
        saves: 0,
        leads: 0,
      });
    });

    it('returns ranked leaderboard', async () => {
      const lb = await queryService.getLeaderboard(adminCaller, '7d', undefined, 10, mockNow);
      expect(lb.entries).toHaveLength(2);
      expect(lb.entries[0].cardId).toBe('card-emp-2'); // 20 views
      expect(lb.entries[1].cardId).toBe('card-emp-1'); // 15 views
    });
  });

  describe('Role Scoping & Restrictions', () => {
    const employeeCaller: CallerContext = {
      personId: 'person-emp-1',
      role: 'employee',
      tenantId: 'tenant-1',
    };

    it('allows employee to query their own card analytics', async () => {
      const summary = await queryService.getSummary(
        employeeCaller,
        '7d',
        'card-emp-1',
        undefined,
        mockNow
      );
      expect(summary.totalViews).toBe(15); // only card-emp-1
    });

    it('blocks employee from viewing another person card', async () => {
      await expect(
        queryService.getSummary(employeeCaller, '7d', 'card-emp-2', undefined, mockNow)
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks employee from accessing leaderboard', async () => {
      await expect(
        queryService.getLeaderboard(employeeCaller, '7d', undefined, 10, mockNow)
      ).rejects.toThrow(ForbiddenException);
    });

    it('shows a branch manager nothing from a branch that is not theirs', async () => {
      const other: CallerContext = {
        personId: 'bm-2',
        role: 'branch_manager',
        tenantId: 'tenant-1',
        scope: { branchId: 'branch-pune' },
      };

      const summary = await queryService.getSummary(other, '7d', undefined, 'branch-blr', mockNow);
      expect(summary.totalViews).toBe(0);
      await expect(
        queryService.getSummary(other, '7d', 'card-emp-1', undefined, mockNow)
      ).rejects.toThrow(ForbiddenException);
    });

    it('shows nothing to a manager or employee when card ownership is unknown', async () => {
      const blind = new AnalyticsQueryService(store);
      for (const role of ['employee', 'branch_manager'] as const) {
        const summary = await blind.getSummary(
          { personId: 'x', role, tenantId: 'tenant-1' },
          '7d',
          undefined,
          undefined,
          mockNow
        );
        expect(summary.totalViews).toBe(0);
      }
    });

    it('scopes branch manager to branch cards', async () => {
      const bmCaller: CallerContext = {
        personId: 'bm-1',
        role: 'branch_manager',
        tenantId: 'tenant-1',
        scope: { branchId: 'branch-blr' },
      };

      const lb = await queryService.getLeaderboard(bmCaller, '7d', undefined, 10, mockNow);
      expect(lb.entries).toHaveLength(2);
    });
  });

  describe('Retention Cleaner', () => {
    it('computes correct statutory cutoff dates per plan', () => {
      const starterCutoff = cleaner.calculateCutoffDate('starter', mockNow);
      const diffDaysStarter = Math.round(
        (mockNow.getTime() - starterCutoff.getTime()) / (1000 * 60 * 60 * 24)
      );
      expect(diffDaysStarter).toBe(RETENTION_DAYS.starter);

      const businessCutoff = cleaner.calculateCutoffDate('business', mockNow);
      const diffDaysBusiness = Math.round(
        (mockNow.getTime() - businessCutoff.getTime()) / (1000 * 60 * 60 * 24)
      );
      expect(diffDaysBusiness).toBe(RETENTION_DAYS.business);
    });

    it('triggers purge of raw events while rollups remain intact', async () => {
      const count = await cleaner.cleanPlanEvents('starter', mockNow);
      expect(count).toBe(42);
      expect(store.purgedCount).toBe(42);
      // Rollups are not purged
      expect(store.rollups.size).toBe(3);
    });
  });
});
