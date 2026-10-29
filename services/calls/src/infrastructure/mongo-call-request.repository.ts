import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { CallRequestDoc } from '../domain/call-request.js';
import { CallRequestStatus } from '@onebridge/api-contracts';

export class MongoCallRequestRepository extends GlobalRepository<CallRequestDoc> {
  constructor(dbOrHandle: MongoConnectionHandle) {
    super(dbOrHandle, 'call_requests');
  }

  async insert(doc: CallRequestDoc): Promise<void> {
    await this.insertOne(doc as Parameters<GlobalRepository<CallRequestDoc>['insertOne']>[0]);
  }

  async findById(id: string): Promise<CallRequestDoc | null> {
    return this.findOne({ id } as Parameters<GlobalRepository<CallRequestDoc>['findOne']>[0]);
  }

  async update(doc: CallRequestDoc): Promise<void> {
    await this.updateOne(
      { id: doc.id } as Parameters<GlobalRepository<CallRequestDoc>['updateOne']>[0],
      { $set: doc } as Parameters<GlobalRepository<CallRequestDoc>['updateOne']>[1]
    );
  }

  async findOpenByRequesterAndReceiver(
    requesterPersonId: string,
    receiverId: string
  ): Promise<CallRequestDoc | null> {
    const filter = {
      requesterPersonId,
      receiverId,
      status: { $in: ['requested', 'scheduled', 'rescheduling'] },
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .limit(1)
      .toArray();
    return (docs[0] as unknown as CallRequestDoc) || null;
  }

  async countSentInCurrentMonth(
    requesterPersonId: string,
    monthIsoPrefix: string
  ): Promise<number> {
    const filter = {
      requesterPersonId,
      createdAt: { $regex: `^${monthIsoPrefix}` },
    };
    return this.collection.countDocuments(filter as Parameters<typeof this.collection.countDocuments>[0]);
  }

  async countReceivedInCurrentMonth(
    receiverId: string,
    monthIsoPrefix: string
  ): Promise<number> {
    const filter = {
      receiverId,
      createdAt: { $regex: `^${monthIsoPrefix}` },
    };
    return this.collection.countDocuments(filter as Parameters<typeof this.collection.countDocuments>[0]);
  }

  async findByRequester(
    requesterPersonId: string,
    status?: CallRequestStatus,
    limit = 20,
    cursor?: string
  ): Promise<{ items: CallRequestDoc[]; nextCursor?: string }> {
    const filter: Record<string, unknown> = { requesterPersonId };
    if (status) filter.status = status;
    if (cursor) filter.createdAt = { $lt: cursor };

    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray();

    const items = (docs as unknown as CallRequestDoc[]).slice(0, limit);
    const hasMore = docs.length > limit;
    const nextCursor = hasMore ? items[items.length - 1].createdAt : undefined;

    return { items, nextCursor };
  }

  async findByReceiver(
    receiverId: string,
    status?: CallRequestStatus,
    limit = 20,
    cursor?: string
  ): Promise<{ items: CallRequestDoc[]; nextCursor?: string }> {
    const filter: Record<string, unknown> = { receiverId };
    if (status) filter.status = status;
    if (cursor) filter.createdAt = { $lt: cursor };

    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray();

    const items = (docs as unknown as CallRequestDoc[]).slice(0, limit);
    const hasMore = docs.length > limit;
    const nextCursor = hasMore ? items[items.length - 1].createdAt : undefined;

    return { items, nextCursor };
  }

  async findByOrg(
    tenantId: string,
    status?: CallRequestStatus,
    limit = 20,
    cursor?: string
  ): Promise<{ items: CallRequestDoc[]; nextCursor?: string }> {
    const filter: Record<string, unknown> = {
      $or: [{ tenantId }, { receiverId: tenantId }],
    };
    if (status) filter.status = status;
    if (cursor) filter.createdAt = { $lt: cursor };

    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .toArray();

    const items = (docs as unknown as CallRequestDoc[]).slice(0, limit);
    const hasMore = docs.length > limit;
    const nextCursor = hasMore ? items[items.length - 1].createdAt : undefined;

    return { items, nextCursor };
  }

  async findExpiredRequests(nowIso: string): Promise<CallRequestDoc[]> {
    const filter = {
      status: 'requested',
      expiresAt: { $lt: nowIso },
    };
    const docs = await this.collection
      .find(filter as Parameters<typeof this.collection.find>[0])
      .limit(100)
      .toArray();
    return docs as unknown as CallRequestDoc[];
  }
}
