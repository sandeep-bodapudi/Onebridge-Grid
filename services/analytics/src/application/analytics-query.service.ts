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

export interface CardDirectoryEntry {
  cardId: string;
  seatId: string;
  personId?: string;
  branchId?: string;
  personName: string;
  branchName?: string;
}

/** Who each card belongs to. Cards owns this; analytics only asks. */
export interface CardDirectory {
  listCards(tenantId: string): Promise<CardDirectoryEntry[]>;
}

export type LeaderboardEntry = CardDirectoryEntry & Omit<LeaderboardEntryResult, 'cardId'> & { rank: number };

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
    private readonly directory?: CardDirectory
  ) {}

  private async cardsOf(
    tenantId: string,
    matches: (card: CardDirectoryEntry) => boolean
  ): Promise<string[]> {
    // No directory means we cannot tell whose a card is, so nothing is shown.
    const cards = this.directory ? await this.directory.listCards(tenantId) : [];
    return cards.filter(matches).map((c) => c.cardId);
  }

  /** `undefined` means the whole company; `[]` means nothing. */
  private async resolveAllowedCardIds(
    caller: CallerContext,
    requestedCardId?: string,
    requestedBranchId?: string
  ): Promise<string[] | undefined> {
    const { role, tenantId, personId, scope } = caller;
    let allowed: string[] | undefined;
    let refusal = '';

    if (role === 'employee') {
      allowed = await this.cardsOf(tenantId, (c) => c.personId === personId);
      refusal = 'Employees can only view analytics for their own card';
    } else if (role === 'branch_manager') {
      // The manager's own branch wins over whatever the request asks for.
      const branchId = scope?.branchId || requestedBranchId;
      allowed = branchId ? await this.cardsOf(tenantId, (c) => c.branchId === branchId) : [];
      refusal = 'Branch Managers can only view analytics for cards in their branch';
    }

    if (allowed) {
      if (!requestedCardId) return allowed;
      if (!allowed.includes(requestedCardId)) throw new ForbiddenException(refusal);
      return [requestedCardId];
    }

    // super_admin, owner, admin, viewer
    if (requestedCardId) return [requestedCardId];
    if (requestedBranchId) return this.cardsOf(tenantId, (c) => c.branchId === requestedBranchId);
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
  ): Promise<{ points: TimeseriesPointResult[]; period: string; interval: 'day' }> {
    const cardIds = await this.resolveAllowedCardIds(caller, cardId, branchId);

    const { startDate, endDate, allDates } = calculateDateRange(period, now);

    if (cardIds !== undefined && cardIds.length === 0) {
      return {
        period,
        interval: 'day',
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

    return { points: continuousPoints, period, interval: 'day' };
  }

  async getLeaderboard(
    caller: CallerContext,
    period: AnalyticsPeriod = '7d',
    branchId?: string,
    limit = 10,
    now: Date = new Date()
  ): Promise<{ entries: LeaderboardEntry[] }> {
    if (caller.role === 'employee') {
      throw new ForbiddenException(
        'Leaderboard is restricted to Admin and Branch Manager roles'
      );
    }

    const cappedLimit = Math.min(Math.max(limit || 10, 1), 50);
    const { startDate, endDate } = calculateDateRange(period, now);
    const cardIds = await this.resolveAllowedCardIds(caller, undefined, branchId);

    if (cardIds !== undefined && cardIds.length === 0) {
      return { entries: [] };
    }

    const rows = await this.store.getLeaderboard(
      caller.tenantId,
      cardIds,
      cappedLimit,
      startDate,
      endDate
    );
    if (rows.length === 0 || !this.directory) return { entries: [] };

    const cards = new Map((await this.directory.listCards(caller.tenantId)).map((c) => [c.cardId, c]));
    // A count for a card the company no longer has is not shown.
    const known = rows.filter((row) => cards.has(row.cardId));
    return {
      entries: known.map((row, i) => ({ ...cards.get(row.cardId)!, ...row, rank: i + 1 })),
    };
  }
}
