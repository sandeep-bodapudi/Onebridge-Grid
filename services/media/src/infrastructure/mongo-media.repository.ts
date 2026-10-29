import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { MediaFileDoc, MediaStatus } from '../domain/media.js';

export class MongoMediaRepository extends GlobalRepository<MediaFileDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'media_files');
  }

  async insert(doc: MediaFileDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<MediaFileDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<MediaFileDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<MediaFileDoc>['findOne']>[0]);
  }

  async addGrant(id: string, grantee: string): Promise<boolean> {
    const result = await this.updateOne(
      { id } as Parameters<GlobalRepository<MediaFileDoc>['updateOne']>[0],
      {
        $addToSet: { grants: grantee },
      } as Parameters<GlobalRepository<MediaFileDoc>['updateOne']>[1]
    );
    return result.matchedCount > 0;
  }

  async updateStatus(id: string, status: MediaStatus): Promise<boolean> {
    const result = await this.updateOne(
      { id } as Parameters<GlobalRepository<MediaFileDoc>['updateOne']>[0],
      {
        $set: { status },
      } as Parameters<GlobalRepository<MediaFileDoc>['updateOne']>[1]
    );
    return result.matchedCount > 0;
  }

  async findExpiredOrBlocked(olderThanIso: string): Promise<MediaFileDoc[]> {
    const filter = {
      $or: [
        { status: 'blocked', createdAt: { $lt: olderThanIso } },
        { purpose: 'export', createdAt: { $lt: olderThanIso } },
      ],
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .toArray();
    return docs as unknown as MediaFileDoc[];
  }

  async deleteById(id: string): Promise<boolean> {
    const result = await this.collection.deleteOne(
      { id } as Parameters<typeof this.collection.deleteOne>[0]
    );
    return result.deletedCount > 0;
  }
}
