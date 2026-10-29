import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { BlockDoc } from '../domain/block.js';

export class MongoBlockRepository extends GlobalRepository<BlockDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'blocks');
  }

  async insert(doc: BlockDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<BlockDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<BlockDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<BlockDoc>['findOne']>[0]);
  }

  async update(doc: BlockDoc): Promise<void> {
    await this.updateOne(
      { id: doc.id } as Parameters<GlobalRepository<BlockDoc>['updateOne']>[0],
      { $set: doc } as Parameters<GlobalRepository<BlockDoc>['updateOne']>[1]
    );
  }

  /**
   * Bilateral block check: returns active block if personA blocked personB OR personB blocked personA.
   */
  async findActiveBilateralBlock(personA: string, personB: string): Promise<BlockDoc | null> {
    const filter = {
      status: 'active',
      $or: [
        { blockerPersonId: personA, blockedPersonId: personB },
        { blockerPersonId: personB, blockedPersonId: personA },
      ],
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .limit(1)
      .toArray();
    return (docs[0] as unknown as BlockDoc) || null;
  }

  async findActiveByBlockerAndBlocked(blockerPersonId: string, blockedPersonId: string): Promise<BlockDoc | null> {
    const filter = {
      blockerPersonId,
      blockedPersonId,
      status: 'active',
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .limit(1)
      .toArray();
    return (docs[0] as unknown as BlockDoc) || null;
  }

  async listActiveByBlocker(blockerPersonId: string): Promise<BlockDoc[]> {
    const filter = {
      blockerPersonId,
      status: 'active',
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .toArray();
    return docs as unknown as BlockDoc[];
  }

  /**
   * Returns list of all person IDs that this user cannot interact with
   * (either user blocked them or was blocked by them).
   */
  async findBlockedOrBlockerIds(personId: string): Promise<string[]> {
    const filter = {
      status: 'active',
      $or: [
        { blockerPersonId: personId },
        { blockedPersonId: personId },
      ],
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .toArray();

    const ids = new Set<string>();
    for (const d of docs as unknown as BlockDoc[]) {
      if (d.blockerPersonId === personId) {
        ids.add(d.blockedPersonId);
      } else {
        ids.add(d.blockerPersonId);
      }
    }
    return Array.from(ids);
  }
}
