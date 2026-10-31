import { Db } from 'mongodb';
import {
  TenantScopedRepository,
  MongoConnectionHandle,
  TenantContext,
  TenantIsolationError,
} from '@onebridge/shared';
import {
  RawAnalyticsEventDoc,
  DailyRollupDoc,
} from '../domain/analytics-event.js';
import {
  AnalyticsStore,
  RollupIncrement,
  AnalyticsSummaryResult,
  TimeseriesPointResult,
  LeaderboardEntryResult,
} from '../domain/analytics-store.interface.js';

export class MongoAnalyticsStore implements AnalyticsStore {
  private readonly eventsRepo: TenantScopedRepository<RawAnalyticsEventDoc>;
  private readonly rollupsRepo: TenantScopedRepository<DailyRollupDoc>;
  private readonly internalDb: Db;

  constructor(dbOrHandle: Db | MongoConnectionHandle) {
    this.internalDb =
      dbOrHandle instanceof MongoConnectionHandle
        ? dbOrHandle._getInternalDb()
        : dbOrHandle;
    this.eventsRepo = new TenantScopedRepository<RawAnalyticsEventDoc>(
      dbOrHandle,
      'analytics_events'
    );
    this.rollupsRepo = new TenantScopedRepository<DailyRollupDoc>(
      dbOrHandle,
      'analytics_daily_rollups'
    );
  }

  async createIndexes(): Promise<void> {
    try {
      await this.eventsRepo.createIndex(
        { tenantId: 1, createdAt: -1 },
        { name: 'idx_analytics_events_tenant_created' }
      );
      await this.eventsRepo.createIndex(
        { tenantId: 1, cardId: 1, sessionHash: 1, eventType: 1 },
        { name: 'idx_analytics_events_dedup' }
      );
      await this.eventsRepo.createIndex(
        { tenantId: 1, eventType: 1, createdAt: -1 },
        { name: 'idx_analytics_events_type_created' }
      );
      await this.rollupsRepo.createIndex(
        { tenantId: 1, cardId: 1, date: -1 },
        { name: 'idx_daily_rollups_card_date' }
      );
      await this.rollupsRepo.createIndex(
        { tenantId: 1, date: -1 },
        { name: 'idx_daily_rollups_tenant_date' }
      );
    } catch {
      // Indexes may already exist
    }
  }

  async recordEvents(tenantId: string, events: RawAnalyticsEventDoc[]): Promise<void> {
    if (events.length === 0) return;
    await TenantContext.run(tenantId, async () => {
      const docsToInsert = events.map((event) => {
        if (event.tenantId && event.tenantId !== tenantId) {
          throw new TenantIsolationError(
            `TenantIsolationError: Event tenantId "${event.tenantId}" does not match target tenantId "${tenantId}"`
          );
        }
        return {
          ...event,
          tenantId,
        };
      });
      await this.eventsRepo.insertMany(docsToInsert as any);
    });
  }

  async updateDailyRollups(tenantId: string, increments: RollupIncrement[]): Promise<void> {
    if (increments.length === 0) return;
    await TenantContext.run(tenantId, async () => {
      for (const inc of increments) {
        const id = `${tenantId}_${inc.cardId}_${inc.date}`;
        const incFields: Record<string, number> = {};
        if (inc.views) incFields.views = inc.views;
        if (inc.uniqueVisitors) incFields.uniqueVisitors = inc.uniqueVisitors;
        if (inc.saves) incFields.saves = inc.saves;
        if (inc.leads) incFields.leads = inc.leads;
        if (inc.shares) incFields.shares = inc.shares;
        if (inc.qrScans) incFields.qrScans = inc.qrScans;
        if (inc.nfcTaps) incFields.nfcTaps = inc.nfcTaps;
        if (inc.sourceTag) incFields[`sourceCounts.${inc.sourceTag}`] = 1;

        const updateDoc: Record<string, unknown> = {
          $set: { updatedAt: new Date() },
          $setOnInsert: {
            id,
            tenantId,
            cardId: inc.cardId,
            date: inc.date,
          },
        };

        if (Object.keys(incFields).length > 0) {
          updateDoc.$inc = incFields;
        }

        await this.rollupsRepo.updateOne(
          { tenantId, cardId: inc.cardId, date: inc.date } as any,
          updateDoc as any,
          { upsert: true }
        );
      }
    });
  }

  async hasSessionVisited(
    tenantId: string,
    cardId: string,
    date: string,
    sessionHash: string
  ): Promise<boolean> {
    return await TenantContext.run(tenantId, async () => {
      const startOfDay = new Date(`${date}T00:00:00.000Z`);
      const endOfDay = new Date(`${date}T23:59:59.999Z`);
      const count = await this.eventsRepo.countDocuments({
        tenantId,
        cardId,
        sessionHash,
        eventType: 'card_viewed',
        occurredAt: { $gte: startOfDay, $lte: endOfDay },
      } as any);
      return count > 0;
    });
  }

  async getSummary(
    tenantId: string,
    cardIds: string[] | undefined,
    startDate: string,
    endDate: string
  ): Promise<AnalyticsSummaryResult> {
    return await TenantContext.run(tenantId, async () => {
      const filter: Record<string, unknown> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate },
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds };
      }

      const rollups = await this.rollupsRepo.find(filter as any);

      let totalViews = 0;
      let uniqueVisitors = 0;
      let contactSaves = 0;
      let leadsGenerated = 0;
      let shares = 0;
      const sourceBreakdown: Record<string, number> = {
        qr: 0,
        nfc: 0,
        direct: 0,
        social: 0,
      };

      for (const r of rollups) {
        totalViews += r.views || 0;
        uniqueVisitors += r.uniqueVisitors || 0;
        contactSaves += r.saves || 0;
        leadsGenerated += r.leads || 0;
        shares += r.shares || 0;
        if (r.sourceCounts && typeof r.sourceCounts === 'object') {
          for (const [tag, count] of Object.entries(r.sourceCounts)) {
            sourceBreakdown[tag] = (sourceBreakdown[tag] || 0) + (count as number);
          }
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
    });
  }

  async getTimeseries(
    tenantId: string,
    cardIds: string[] | undefined,
    startDate: string,
    endDate: string
  ): Promise<TimeseriesPointResult[]> {
    return await TenantContext.run(tenantId, async () => {
      const filter: Record<string, unknown> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate },
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds };
      }

      const rollups = await this.rollupsRepo.find(filter as any);
      const dateMap = new Map<string, { views: number; saves: number; leads: number }>();

      for (const r of rollups) {
        const existing = dateMap.get(r.date) || { views: 0, saves: 0, leads: 0 };
        existing.views += r.views || 0;
        existing.saves += r.saves || 0;
        existing.leads += r.leads || 0;
        dateMap.set(r.date, existing);
      }

      const sortedDates = Array.from(dateMap.keys()).sort();
      return sortedDates.map((date) => ({
        date,
        views: dateMap.get(date)!.views,
        saves: dateMap.get(date)!.saves,
        leads: dateMap.get(date)!.leads,
      }));
    });
  }

  async getLeaderboard(
    tenantId: string,
    cardIds: string[] | undefined,
    limit: number,
    startDate: string,
    endDate: string
  ): Promise<LeaderboardEntryResult[]> {
    return await TenantContext.run(tenantId, async () => {
      const filter: Record<string, unknown> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate },
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds };
      }

      const rollups = await this.rollupsRepo.find(filter as any);
      const cardMap = new Map<string, { views: number; saves: number; leads: number }>();

      for (const r of rollups) {
        const existing = cardMap.get(r.cardId) || { views: 0, saves: 0, leads: 0 };
        existing.views += r.views || 0;
        existing.saves += r.saves || 0;
        existing.leads += r.leads || 0;
        cardMap.set(r.cardId, existing);
      }

      const entries = Array.from(cardMap.entries()).map(([cardId, counts]) => ({
        cardId,
        ...counts,
      }));

      entries.sort((a, b) => b.views - a.views);
      return entries.slice(0, limit);
    });
  }

  async purgeRawEventsBefore(olderThan: Date): Promise<number> {
    const res = await this.internalDb
      .collection('analytics_events')
      .deleteMany({ createdAt: { $lt: olderThan } });
    return res.deletedCount;
  }
}
