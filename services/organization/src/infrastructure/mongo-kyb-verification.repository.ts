import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { KybVerificationDoc, KybStatus } from '../domain/kyb-verification.js';

export class MongoKybVerificationRepository extends TenantScopedRepository<KybVerificationDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'kyb_verifications');
  }

  async create(doc: KybVerificationDoc): Promise<KybVerificationDoc> {
    await TenantContext.run(doc.tenantId, async () => {
      await this.insertOne(doc as unknown as Parameters<typeof this.insertOne>[0]);
    });
    return doc;
  }

  async findById(tenantId: string, id: string): Promise<KybVerificationDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ id } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as KybVerificationDoc) : null;
    });
  }

  async findByTenantId(tenantId: string): Promise<KybVerificationDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ tenantId } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as KybVerificationDoc) : null;
    });
  }

  async update(tenantId: string, id: string, update: Partial<KybVerificationDoc>): Promise<KybVerificationDoc | null> {
    return TenantContext.run(tenantId, async () => {
      await this.updateOne(
        { id } as unknown as Parameters<typeof this.updateOne>[0],
        { $set: { ...update, updatedAt: new Date().toISOString() } } as unknown as Parameters<typeof this.updateOne>[1]
      );
      return this.findById(tenantId, id);
    });
  }

  /** Ops queue global lookup without tenant constraint */
  async findGlobalById(id: string): Promise<KybVerificationDoc | null> {
    const doc = await this.collection.findOne({ id } as unknown as Parameters<typeof this.collection.findOne>[0]);
    return doc ? (doc as unknown as KybVerificationDoc) : null;
  }

  /** Ops queue list with status filter and FIFO order */
  async listQueue(
    status?: KybStatus,
    limit: number = 50,
    offset: number = 0
  ): Promise<{ items: KybVerificationDoc[]; total: number }> {
    const filter = status ? { status } : {};
    const [items, total] = await Promise.all([
      this.collection
        .find(filter as unknown as Parameters<typeof this.collection.find>[0])
        .sort({ submittedAt: 1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filter as unknown as Parameters<typeof this.collection.countDocuments>[0]),
    ]);

    return {
      items: items as unknown as KybVerificationDoc[],
      total,
    };
  }
}
