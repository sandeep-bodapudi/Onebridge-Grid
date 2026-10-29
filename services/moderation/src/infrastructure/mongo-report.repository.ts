import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { ReportDoc, ReportStatus, ReportPriority } from '../domain/report.js';

export class MongoReportRepository extends GlobalRepository<ReportDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'reports');
  }

  async insert(doc: ReportDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<ReportDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<ReportDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<ReportDoc>['findOne']>[0]);
  }

  async update(doc: ReportDoc): Promise<void> {
    await this.updateOne(
      { id: doc.id } as Parameters<GlobalRepository<ReportDoc>['updateOne']>[0],
      { $set: doc } as Parameters<GlobalRepository<ReportDoc>['updateOne']>[1]
    );
  }

  async findQueue(params: {
    status?: ReportStatus;
    priority?: ReportPriority;
    page?: number;
    limit?: number;
  }): Promise<{ items: ReportDoc[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (params.status) filter.status = params.status;
    if (params.priority) filter.priority = params.priority;

    const page = params.page && params.page > 0 ? params.page : 1;
    const limit = params.limit && params.limit > 0 ? Math.min(params.limit, 100) : 20;
    const skip = (page - 1) * limit;

    const total = await this.collection.countDocuments(filter as Parameters<typeof this.collection.countDocuments>[0]);
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      // Prioritize high priority score (100 vs 10), then oldest first for fairness
      .sort({ priorityScore: -1, createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return {
      items: docs as unknown as ReportDoc[],
      total,
    };
  }

  async countByTarget(targetType: string, targetId: string): Promise<number> {
    return this.collection.countDocuments({
      targetType,
      targetId,
    } as Parameters<typeof this.collection.countDocuments>[0]);
  }
}
