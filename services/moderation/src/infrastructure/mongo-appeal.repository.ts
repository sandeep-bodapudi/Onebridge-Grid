import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { AppealDoc } from '../domain/appeal.js';

export class MongoAppealRepository extends GlobalRepository<AppealDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'appeals');
  }

  async insert(doc: AppealDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<AppealDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<AppealDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<AppealDoc>['findOne']>[0]);
  }

  async findByActionId(moderationActionId: string): Promise<AppealDoc | null> {
    return this.findOne({ moderationActionId } as Parameters<GlobalRepository<AppealDoc>['findOne']>[0]);
  }

  async update(doc: AppealDoc): Promise<void> {
    await this.updateOne(
      { id: doc.id } as Parameters<GlobalRepository<AppealDoc>['updateOne']>[0],
      { $set: doc } as Parameters<GlobalRepository<AppealDoc>['updateOne']>[1]
    );
  }

  async listQueue(params: {
    status?: 'submitted' | 'approved' | 'rejected';
    page?: number;
    limit?: number;
  }): Promise<{ items: AppealDoc[]; total: number }> {
    const filter: Record<string, unknown> = {};
    if (params.status) filter.status = params.status;

    const page = params.page && params.page > 0 ? params.page : 1;
    const limit = params.limit && params.limit > 0 ? Math.min(params.limit, 100) : 20;
    const skip = (page - 1) * limit;

    const total = await this.collection.countDocuments(filter as Parameters<typeof this.collection.countDocuments>[0]);
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .toArray();

    return {
      items: docs as unknown as AppealDoc[],
      total,
    };
  }
}
