import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { ModerationActionDoc } from '../domain/moderation-action.js';

export class MongoModerationActionRepository extends GlobalRepository<ModerationActionDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'moderation_actions');
  }

  async insert(doc: ModerationActionDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<ModerationActionDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<ModerationActionDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<ModerationActionDoc>['findOne']>[0]);
  }

  async listByTarget(targetType: string, targetId: string): Promise<ModerationActionDoc[]> {
    const docs = await this.collection
      .find({ targetType, targetId } as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .toArray();
    return docs as unknown as ModerationActionDoc[];
  }

  async listRecent(limit = 50): Promise<ModerationActionDoc[]> {
    const docs = await this.collection
      .find({} as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs as unknown as ModerationActionDoc[];
  }
}
