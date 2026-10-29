import { MongoConnectionHandle, TenantScopedRepository } from '@onebridge/shared';
import { HandoverSummaryDoc } from '../domain/handover-summary.js';

type HandoverSummaryFilter = NonNullable<Parameters<TenantScopedRepository<HandoverSummaryDoc>['replaceOne']>[0]>;
type HandoverSummaryInsertDoc = Parameters<TenantScopedRepository<HandoverSummaryDoc>['insertOne']>[0];

export class MongoHandoverSummaryRepository extends TenantScopedRepository<HandoverSummaryDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'handover_summaries');
  }

  async save(summary: HandoverSummaryDoc): Promise<HandoverSummaryDoc> {
    const filter = { seatId: summary.seatId } as HandoverSummaryFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      summary.updatedAt = new Date();
      await this.replaceOne(filter, summary);
    } else {
      await this.insertOne(summary as HandoverSummaryInsertDoc);
    }
    return summary;
  }

  async findBySeatId(seatId: string): Promise<HandoverSummaryDoc | null> {
    return this.findOne({ seatId } as HandoverSummaryFilter);
  }

  async createIndexes(): Promise<void> {
    await this.collection.createIndex({ tenantId: 1, seatId: 1 });
  }
}
