import { TenantScopedRepository, MongoConnectionHandle, TenantIsolationError } from '@onebridge/shared';
import {
  NotificationProps,
  NotificationPreferencesProps,
  NotificationStatus,
  NotificationChannel,
} from '../domain/notification.js';
import { DeliveryLog, DeliveryStatus } from '../domain/channels.js';

export interface NotificationDoc extends NotificationProps {
  [key: string]: unknown;
}

export interface NotificationPreferencesDoc extends NotificationPreferencesProps {
  [key: string]: unknown;
}

export interface DeliveryLogDoc extends DeliveryLog {
  [key: string]: unknown;
}

export class MongoNotificationRepository extends TenantScopedRepository<NotificationDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'notifications');
  }

  async findForRecipient(
    recipientPersonId: string,
    options: { status?: NotificationStatus | 'all'; limit?: number; offset?: number } = {}
  ): Promise<{ items: NotificationProps[]; total: number; unreadCount: number }> {
    const limit = options.limit ?? 20;
    const offset = options.offset ?? 0;
    const activeTenantId = this.getActiveTenantId();

    const baseFilter: Record<string, unknown> = {
      tenantId: activeTenantId,
      recipientPersonId,
    };

    if (options.status && options.status !== 'all') {
      baseFilter.status = options.status;
    }

    const unreadFilter = { tenantId: activeTenantId, recipientPersonId, status: 'unread' as const };

    const [items, total, unreadCount] = await Promise.all([
      this.collection
        .find(baseFilter)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .toArray() as unknown as Promise<NotificationProps[]>,
      this.collection.countDocuments(baseFilter),
      this.collection.countDocuments(unreadFilter),
    ]);

    return { items, total, unreadCount };
  }

  async countUnread(recipientPersonId: string): Promise<number> {
    const activeTenantId = this.getActiveTenantId();
    return this.collection.countDocuments({
      tenantId: activeTenantId,
      recipientPersonId,
      status: 'unread' as const,
    });
  }

  async markAsRead(notificationId: string, recipientPersonId: string): Promise<NotificationProps | null> {
    const activeTenantId = this.getActiveTenantId();
    const now = new Date().toISOString();

    const result = await this.collection.findOneAndUpdate(
      { id: notificationId, tenantId: activeTenantId, recipientPersonId },
      { $set: { status: 'read', readAt: now } },
      { returnDocument: 'after' }
    );

    return (result as unknown as NotificationProps) || null;
  }

  async markAllAsRead(recipientPersonId: string): Promise<number> {
    const activeTenantId = this.getActiveTenantId();
    const now = new Date().toISOString();

    const result = await this.collection.updateMany(
      { tenantId: activeTenantId, recipientPersonId, status: 'unread' },
      { $set: { status: 'read', readAt: now } }
    );

    return result.modifiedCount;
  }

  async createIndexes(): Promise<void> {
    await this.collection.createIndex({ id: 1 }, { unique: true });
    await this.collection.createIndex({ tenantId: 1, recipientPersonId: 1, createdAt: -1 });
    await this.collection.createIndex({ tenantId: 1, recipientPersonId: 1, status: 1 });
  }
}

export class MongoNotificationPreferencesRepository extends TenantScopedRepository<NotificationPreferencesDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'notification_preferences');
  }

  async findByPerson(recipientPersonId: string): Promise<NotificationPreferencesProps | null> {
    const activeTenantId = this.getActiveTenantId();
    const doc = await this.findOne({
      tenantId: activeTenantId,
      recipientPersonId,
    } as Parameters<typeof this.findOne>[0]);

    return (doc as unknown as NotificationPreferencesProps) || null;
  }

  async savePreferences(preferences: NotificationPreferencesProps): Promise<void> {
    const activeTenantId = this.getActiveTenantId();
    if (preferences.tenantId && preferences.tenantId !== activeTenantId) {
      throw new TenantIsolationError(
        `TenantIsolationError: Cannot save preferences with mismatched tenantId: expected ${activeTenantId}, got ${preferences.tenantId}`
      );
    }
    const doc: NotificationPreferencesDoc = {
      ...preferences,
      tenantId: activeTenantId,
    };

    await this.collection.replaceOne(
      { tenantId: activeTenantId, recipientPersonId: preferences.recipientPersonId },
      doc,
      { upsert: true }
    );
  }

  async createIndexes(): Promise<void> {
    await this.collection.createIndex({ id: 1 }, { unique: true });
    await this.collection.createIndex({ tenantId: 1, recipientPersonId: 1 }, { unique: true });
  }
}

export class MongoDeliveryLogRepository extends TenantScopedRepository<DeliveryLogDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'notification_delivery_logs');
  }

  async logDelivery(log: DeliveryLog): Promise<void> {
    const activeTenantId = this.getActiveTenantId();
    await this.collection.insertOne({
      ...log,
      tenantId: activeTenantId,
    });
  }

  async findPendingRetries(beforeIso?: string): Promise<DeliveryLog[]> {
    const nowIso = beforeIso || new Date().toISOString();
    const activeTenantId = this.getActiveTenantId();
    const filter = {
      tenantId: activeTenantId,
      status: 'retry_pending' as const,
      nextAttemptAt: { $lte: nowIso },
    };
    const docs = await this.collection.find(filter).sort({ nextAttemptAt: 1 }).limit(50).toArray();
    return docs as unknown as DeliveryLog[];
  }

  async updateDelivery(id: string, updates: Partial<DeliveryLog>): Promise<void> {
    const activeTenantId = this.getActiveTenantId();
    await this.collection.updateOne(
      { tenantId: activeTenantId, id },
      { $set: updates }
    );
  }

  async findRecentDeliveries(
    filterOptions: { status?: DeliveryStatus; channel?: NotificationChannel; tenantId?: string } = {},
    pagination: { limit?: number; offset?: number } = {}
  ): Promise<{ items: DeliveryLog[]; total: number }> {
    const activeTenantId = this.getActiveTenantId();
    const query: Record<string, unknown> = {};
    if (activeTenantId !== 'global') {
      query.tenantId = activeTenantId;
    } else if (filterOptions.tenantId) {
      query.tenantId = filterOptions.tenantId;
    }
    if (filterOptions.status) query.status = filterOptions.status;
    if (filterOptions.channel) query.channel = filterOptions.channel;

    const limit = pagination.limit ?? 50;
    const offset = pagination.offset ?? 0;

    const [docs, total] = await Promise.all([
      this.collection.find(query).sort({ attemptedAt: -1 }).skip(offset).limit(limit).toArray(),
      this.collection.countDocuments(query),
    ]);

    return {
      items: docs as unknown as DeliveryLog[],
      total,
    };
  }

  async findDeliveryStats(tenantIdFilter?: string): Promise<{
    sent: number;
    failed: number;
    retryPending: number;
    suppressedQuietHours: number;
  }> {
    const activeTenantId = this.getActiveTenantId();
    const baseQuery: Record<string, unknown> = {};
    if (activeTenantId !== 'global') {
      baseQuery.tenantId = activeTenantId;
    } else if (tenantIdFilter) {
      baseQuery.tenantId = tenantIdFilter;
    }
    const [sent, failed, retryPending, suppressedQuietHours] = await Promise.all([
      this.collection.countDocuments({ ...baseQuery, status: 'sent' }),
      this.collection.countDocuments({ ...baseQuery, status: 'failed' }),
      this.collection.countDocuments({ ...baseQuery, status: 'retry_pending' }),
      this.collection.countDocuments({ ...baseQuery, status: 'suppressed_quiet_hours' }),
    ]);

    return { sent, failed, retryPending, suppressedQuietHours };
  }

  async createIndexes(): Promise<void> {
    await this.collection.createIndex({ id: 1 }, { unique: true });
    await this.collection.createIndex({ tenantId: 1, notificationId: 1 });
    await this.collection.createIndex({ tenantId: 1, status: 1, nextAttemptAt: 1 });
  }
}
