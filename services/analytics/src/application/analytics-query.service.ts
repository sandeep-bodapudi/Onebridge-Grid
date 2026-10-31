import { ForbiddenException } from '@nestjs/common';
import { Role } from '@onebridge/shared';
import {
  AnalyticsStore,
  AnalyticsSummaryResult,
  TimeseriesPointResult,
  LeaderboardEntryResult,
} from '../domain/analytics-store.interface.js';

export interface CallerContext {
  personId: string;
  role: Role;
  tenantId: string;
  scope?: {
    branchId?: string;
    departmentId?: string;
    teamId?: string;
  };
}

export interface CardMembershipLookup {
  getCardsForPerson(tenantId: string, personId: string): Promise<string[]>;
  getCardsForBranch(tenantId: string, branchId: string): Promise<string[]>;
}

export type AnalyticsPeriod = '7d' | '30d' | '90d';

export function calculateDateRange(
  period: AnalyticsPeriod = '7d',
  now: Date = new Date()
): { startDate: string; endDate: string; allDates: string[] } {
  const days = period === '90d' ? 90 : period === '30d' ? 30 : 7;
  const endDateStr = now.toISOString().slice(0, 10);

  const allDates: string[] = [];
  const cur = new Date(now);
  cur.setUTCDate(cur.getUTCDate() - (days - 1));

  for (let i = 0; i < days; i++) {
    allDates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  const startDateStr = allDates[0];
  return { startDate: startDateStr, endDate: endDateStr, allDates };
}

export class AnalyticsQueryService {
  constructor(
    private readonly store: AnalyticsStore,
    private readonly cardLookup?: CardMembershipLookup
  ) {}

  private async resolveAllowedCardIds(
    caller: CallerContext,
    requestedCardId?: string,
    requestedBranchId?: string
  ): Promise<string[] | undefined> {
    const { role, tenantId, personId, scope } = caller;

    if (role === 'employee') {
      if (this.cardLookup) {
        const ownCards = await this.cardLookup.getCardsForPerson(tenantId, personId);
        if (requestedCardId) {
          if (!ownCards.includes(requestedCardId)) {
            throw new ForbiddenException('Employees can only view analytics for their own card');
          }
          return [requestedCardId];
        }
        return ownCards;
      }
      if (requestedCardId) {
        return [requestedCardId];
      }
      return [];
    }

    if (role === 'branch_manager') {
      const branchId = requestedBranchId || scope?.branchId;
      if (this.cardLookup && branchId) {
        const branchCards = await this.cardLookup.getCardsForBranch(tenantId, branchId);
        if (requestedCardId) {
          if (!branchCards.includes(requestedCardId)) {
            throw new ForbiddenException('Branch Managers can only view analytics for cards in their branch');
          }
          return [requestedCardId];
        }
        return branchCards;
      }
      if (requestedCardId) {
        return [requestedCardId];
      }
      return undefined;
    }

    // super_admin, owner, admin, viewer
    if (requestedCardId) {
      return [requestedCardId];
    }
    if (requestedBranchId && this.cardLookup) {
      return await this.cardLookup.getCardsForBranch(tenantId, requestedBranchId);
    }
    return undefined;
  }

  async getSummary(
    caller: CallerContext,
    period: AnalyticsPeriod = '7d',
    cardId?: string,
    branchId?: string,
    now: Date = new Date()
  ): Promise<AnalyticsSummaryResult & { period: string }> {
    const cardIds = await this.resolveAllowedCardIds(caller, cardId, branchId);

    // If caller has no cards available (e.g. employee with 0 cards)
    if (cardIds !== undefined && cardIds.length === 0) {
      return {
        totalViews: 0,
        uniqueVisitors: 0,
        contactSaves: 0,
        leadsGenerated: 0,
        shares: 0,
        period,
        sourceBreakdown: { qr: 0, nfc: 0, direct: 0, social: 0 },
      };
    }

    const { startDate, endDate } = calculateDateRange(period, now);
    const summary = await this.store.getSummary(
      caller.tenantId,
      cardIds,
      startDate,
      endDate
    );

    return {
      ...summary,
      period,
    };
  }

  async getTimeseries(
    caller: CallerContext,
    period: AnalyticsPeriod = '7d',
    cardId?: string,
    branchId?: string,
    now: Date = new Date()
  ): Promise<{ points: TimeseriesPointResult[] }> {
    const cardIds = await this.resolveAllowedCardIds(caller, cardId, branchId);

    const { startDate, endDate, allDates } = calculateDateRange(period, now);

    if (cardIds !== undefined && cardIds.length === 0) {
      return {
        points: allDates.map((date) => ({
          date,
          views: 0,
          saves: 0,
          leads: 0,
        })),
      };
    }

    const rawPoints = await this.store.getTimeseries(
      caller.tenantId,
      cardIds,
      startDate,
      endDate
    );

    const pointMap = new Map<string, TimeseriesPointResult>();
    for (const p of rawPoints) {
      pointMap.set(p.date, p);
    }

    const continuousPoints: TimeseriesPointResult[] = allDates.map((date) => {
      const existing = pointMap.get(date);
      if (existing) return existing;
      return {
        date,
        views: 0,
        saves: 0,
        leads: 0,
      };
    });

    return { points: continuousPoints };
  }

  async getLeaderboard(
    caller: CallerContext,
    period: AnalyticsPeriod = '7d',
    branchId?: string,
    limit = 10,
    now: Date = new Date()
  ): Promise<{ items: LeaderboardEntryResult[] }> {
    if (caller.role === 'employee') {
      throw new ForbiddenException(
        'Leaderboard is restricted to Admin and Branch Manager roles'
      );
    }

    const cappedLimit = Math.min(Math.max(limit, 1), 50);
    const { startDate, endDate } = calculateDateRange(period, now);

    let cardIds: string[] | undefined;
    if (caller.role === 'branch_manager') {
      const effectiveBranchId = caller.scope?.branchId || branchId;
      if (this.cardLookup && effectiveBranchId) {
        cardIds = await this.cardLookup.getCardsForBranch(
          caller.tenantId,
          effectiveBranchId
        );
      }
    } else if (branchId && this.cardLookup) {
      cardIds = await this.cardLookup.getCardsForBranch(caller.tenantId, branchId);
    }

    if (cardIds !== undefined && cardIds.length === 0) {
      return { items: [] };
    }

    const items = await this.store.getLeaderboard(
      caller.tenantId,
      cardIds,
      cappedLimit,
      startDate,
      endDate
    );

    return { items };
  }
}
