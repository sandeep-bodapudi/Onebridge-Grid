import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { NfcOrderDoc } from '../domain/nfc-order.js';

export class MongoNfcOrderRepository extends TenantScopedRepository<NfcOrderDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'nfc_orders');
  }

  async create(order: NfcOrderDoc): Promise<NfcOrderDoc> {
    await TenantContext.run(order.tenantId, async () => {
      await this.insertOne(order as unknown as Parameters<typeof this.insertOne>[0]);
    });
    return order;
  }

  async findById(tenantId: string, id: string): Promise<NfcOrderDoc | null> {
    return TenantContext.run(tenantId, async () => {
      const doc = await this.findOne({ id } as unknown as Parameters<typeof this.findOne>[0]);
      return doc ? (doc as unknown as NfcOrderDoc) : null;
    });
  }

  async findByIdGlobal(id: string): Promise<NfcOrderDoc | null> {
    return this.collection.findOne({ id } as unknown as Parameters<typeof this.collection.findOne>[0]);
  }

  async listByTenant(tenantId: string): Promise<NfcOrderDoc[]> {
    return TenantContext.run(tenantId, async () => {
      const docs = await this.find(
        { tenantId } as unknown as Parameters<typeof this.find>[0],
        { sort: { createdAt: -1 } } as unknown as Parameters<typeof this.find>[1]
      );
      return docs as unknown as NfcOrderDoc[];
    });
  }

  async listAllForOps(
    status?: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<{ items: NfcOrderDoc[]; total: number }> {
    const filter = status && status !== 'all' ? { status } : {};
    const [items, total] = await Promise.all([
      this.collection
        .find(filter as unknown as Parameters<typeof this.collection.find>[0])
        .sort({ createdAt: 1 })
        .skip(offset)
        .limit(limit)
        .toArray(),
      this.collection.countDocuments(filter as unknown as Parameters<typeof this.collection.countDocuments>[0]),
    ]);
    return {
      items: items as unknown as NfcOrderDoc[],
      total,
    };
  }

  async update(tenantId: string, id: string, update: Partial<NfcOrderDoc>): Promise<NfcOrderDoc | null> {
    return TenantContext.run(tenantId, async () => {
      await this.updateOne(
        { id } as unknown as Parameters<typeof this.updateOne>[0],
        { $set: { ...update, updatedAt: new Date().toISOString() } } as unknown as Parameters<typeof this.updateOne>[1]
      );
      return this.findById(tenantId, id);
    });
  }

  async updateGlobal(id: string, update: Partial<NfcOrderDoc>): Promise<NfcOrderDoc | null> {
    await this.collection.updateOne(
      { id } as unknown as Parameters<typeof this.collection.updateOne>[0],
      { $set: { ...update, updatedAt: new Date().toISOString() } } as unknown as Parameters<typeof this.collection.updateOne>[1]
    );
    return this.findByIdGlobal(id);
  }
}
