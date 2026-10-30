import { TenantScopedRepository, MongoConnectionHandle, TenantContext } from '@onebridge/shared';
import type { SubscriptionDoc, SubscriptionStatus } from '../domain/subscription.js';

type SubFilter = NonNullable<Parameters<TenantScopedRepository<SubscriptionDoc>['replaceOne']>[0]>;
type SubInsertDoc = Parameters<TenantScopedRepository<SubscriptionDoc>['insertOne']>[0];

export class MongoSubscriptionRepository extends TenantScopedRepository<SubscriptionDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'subscriptions');
  }

  async save(sub: SubscriptionDoc): Promise<SubscriptionDoc> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant && sub.tenantId) {
      return TenantContext.run(sub.tenantId, () => this.save(sub));
    }

    const filter = { id: sub.id } as SubFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      await this.replaceOne(filter, sub);
    } else {
      await this.insertOne(sub as SubInsertDoc);
    }
    return sub;
  }

  async findById(id: string): Promise<SubscriptionDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.findByIdGlobal(id);
    }
    return this.findOne({ id } as SubFilter);
  }

  async findByIdGlobal(id: string): Promise<SubscriptionDoc | null> {
    if (!id) return null;
    return this.collection.findOne({ id } as unknown as Parameters<typeof this.collection.findOne>[0]);
  }

  async findByTenantId(tenantId: string): Promise<SubscriptionDoc | null> {
    return TenantContext.run(tenantId, () => this.findOne({ tenantId } as SubFilter));
  }

  async findByGatewaySubscriptionId(gatewaySubscriptionId: string): Promise<SubscriptionDoc | null> {
    const activeTenant = TenantContext.getTenantId();
    if (!activeTenant) {
      return this.findByGatewaySubscriptionIdGlobal(gatewaySubscriptionId);
    }
    return this.findOne({ gatewaySubscriptionId } as SubFilter);
  }

  async findByGatewaySubscriptionIdGlobal(gatewaySubscriptionId: string): Promise<SubscriptionDoc | null> {
    if (!gatewaySubscriptionId) return null;
    return this.collection.findOne({ gatewaySubscriptionId } as unknown as Parameters<typeof this.collection.findOne>[0]);
  }

  async updateStatus(
    id: string,
    status: SubscriptionStatus,
    metadata?: Record<string, unknown>
  ): Promise<SubscriptionDoc | null> {
    const sub = await this.findById(id);
    if (!sub) return null;

    sub.status = status;
    sub.updatedAt = new Date();
    if (metadata) {
      sub.metadata = { ...(sub.metadata || {}), ...metadata };
    }
    return this.save(sub);
  }

  async updateSeats(
    id: string,
    seats: number,
    pricePerSeatPaise: number,
    metadata?: Record<string, unknown>
  ): Promise<SubscriptionDoc | null> {
    const sub = await this.findById(id);
    if (!sub) return null;

    sub.seats = seats;
    sub.pricePerSeatPaise = pricePerSeatPaise;
    sub.updatedAt = new Date();
    if (metadata) {
      sub.metadata = { ...(sub.metadata || {}), ...metadata };
    }
    return this.save(sub);
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ tenantId: 1, status: 1 });
    await this.createIndex({ gatewaySubscriptionId: 1 });
  }
}
