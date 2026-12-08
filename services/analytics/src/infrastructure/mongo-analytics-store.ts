import {
  TenantScopedRepository,
  MongoConnectionHandle,
  TenantContext,
  TenantIsolationError,
  Filter,
  UpdateFilter,
  OptionalUnlessRequiredId,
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

  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    this.eventsRepo = new TenantScopedRepository<RawAnalyticsEventDoc>(
      dbOrHandle as MongoConnectionHandle,
      'analytics_events'
    );
    this.rollupsRepo = new TenantScopedRepository<DailyRollupDoc>(
      dbOrHandle as MongoConnectionHandle,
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
      const docsToInsert: OptionalUnlessRequiredId<RawAnalyticsEventDoc>[] = events.map((event) => {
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
      await this.eventsRepo.insertMany(docsToInsert);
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
        if (inc.sourceTag) incFields[`sourceCounts.${inc.sourceTag}`] = inc.sourceHits ?? 1;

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

        const filter: Filter<DailyRollupDoc> = {
          tenantId,
          cardId: inc.cardId,
          date: inc.date,
        };

        await this.rollupsRepo.updateOne(
          filter,
          updateDoc as UpdateFilter<DailyRollupDoc>,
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
      const filter: Filter<RawAnalyticsEventDoc> = {
        tenantId,
        cardId,
        sessionHash,
        eventType: 'card_viewed',
        occurredAt: { $gte: startOfDay, $lte: endOfDay } as unknown as Date,
      };
      const count = await this.eventsRepo.countDocuments(filter);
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
      const filter: Filter<DailyRollupDoc> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate } as unknown as string,
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds } as unknown as string;
      }

      const rollups = await this.rollupsRepo.find(filter);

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
          // A scan or tap is followed by a page view that cannot tell it was
          // one, so those views are taken off "direct": one visit, one channel.
          direct: Math.max(0, (sourceBreakdown.direct || 0) - (sourceBreakdown.qr || 0) - (sourceBreakdown.nfc || 0)),
          social: sourceBreakdown.social || 0,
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
      const filter: Filter<DailyRollupDoc> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate } as unknown as string,
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds } as unknown as string;
      }

      const rollups = await this.rollupsRepo.find(filter);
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
      const filter: Filter<DailyRollupDoc> = {
        tenantId,
        date: { $gte: startDate, $lte: endDate } as unknown as string,
      };
      if (cardIds && cardIds.length > 0) {
        filter.cardId = { $in: cardIds } as unknown as string;
      }

      const rollups = await this.rollupsRepo.find(filter);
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
    const rawRepo = this.eventsRepo as unknown as {
      collection: {
        deleteMany: (filter: { createdAt: { $lt: Date } }) => Promise<{ deletedCount: number }>;
      };
    };
    const res = await rawRepo.collection.deleteMany({ createdAt: { $lt: olderThan } });
    return res.deletedCount;
  }
}
