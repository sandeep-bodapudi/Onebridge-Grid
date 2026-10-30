import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { PaymentTransactionDoc } from '../domain/subscription.js';

type TxFilter = NonNullable<Parameters<TenantScopedRepository<PaymentTransactionDoc>['replaceOne']>[0]>;
type TxInsertDoc = Parameters<TenantScopedRepository<PaymentTransactionDoc>['insertOne']>[0];

export class MongoTransactionRepository extends TenantScopedRepository<PaymentTransactionDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'payment_transactions');
  }

  async save(tx: PaymentTransactionDoc): Promise<PaymentTransactionDoc> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant && tx.tenantId) {
      return TenantContext.run(tx.tenantId, () => this.save(tx));
    }

    const filter = { id: tx.id } as TxFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      await this.replaceOne(filter, tx);
    } else {
      await this.insertOne(tx as TxInsertDoc);
    }
    return tx;
  }

  async findById(id: string): Promise<PaymentTransactionDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.findByIdGlobal(id);
    }
    return this.findOne({ id } as TxFilter);
  }

  async findByIdGlobal(id: string): Promise<PaymentTransactionDoc | null> {
    return this.collection.findOne({ id } as unknown as Parameters<typeof this.collection.findOne>[0]);
  }

  async findByEventId(eventId: string): Promise<PaymentTransactionDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.collection.findOne({ eventId } as unknown as Parameters<typeof this.collection.findOne>[0]);
    }
    return this.findOne({ eventId } as TxFilter);
  }

  async listByTenant(tenantId: string): Promise<PaymentTransactionDoc[]> {
    return TenantContext.run(tenantId, () =>
      this.find({ tenantId } as TxFilter, { sort: { createdAt: -1 } })
    );
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ tenantId: 1 });
    await this.createIndex({ eventId: 1 }, { sparse: true });
  }
}
