import crypto from 'node:crypto';
import type { ClientSession, Filter, UpdateFilter } from 'mongodb';
import { GlobalRepository } from '../mongo/global-repository.js';
import type { MongoConnectionHandle } from '../mongo/connection-handle.js';
import type { DomainEvent, PublishableEventBus } from '../event-bus.js';

export type OutboxEventStatus = 'pending' | 'publishing' | 'published' | 'failed';

export interface OutboxEventRecord {
  id: string;
  eventId: string;
  type: string;
  version: string;
  tenantId: string;
  occurredAt: string;
  correlationId: string;
  payload: Record<string, unknown>;
  aggregateVersion?: number;
  status: OutboxEventStatus;
  attempts: number;
  lastError?: string;
  nextAttemptAt?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RelayOptions {
  batchSize?: number;
  maxAttempts?: number;
}

export interface RelayWorkerOptions extends RelayOptions {
  intervalMs?: number;
}

export interface TransactionalOutbox {
  schedule(event: DomainEvent, session?: ClientSession): Promise<OutboxEventRecord>;
  scheduleMany(events: DomainEvent[], session?: ClientSession): Promise<OutboxEventRecord[]>;
  relayPending(bus: PublishableEventBus, options?: RelayOptions): Promise<{ published: number; failed: number }>;
  startRelayWorker(bus: PublishableEventBus, options?: RelayWorkerOptions): void;
  stopRelayWorker(): void;
}

export class MongoTransactionalOutbox
  extends GlobalRepository<OutboxEventRecord>
  implements TransactionalOutbox
{
  private workerInterval: NodeJS.Timeout | null = null;
  private isRelaying = false;

  constructor(handle: MongoConnectionHandle) {
    super(handle, 'outbox_events');
  }

  /**
   * Schedules a domain event inside an optional MongoDB ClientSession.
   * If the transaction aborts, the outbox record is rolled back atomically.
   */
  async schedule(event: DomainEvent, session?: ClientSession): Promise<OutboxEventRecord> {
    const now = new Date().toISOString();
    const record: OutboxEventRecord = {
      id: crypto.randomUUID(),
      eventId: event.eventId,
      type: event.type,
      version: event.version,
      tenantId: event.tenantId,
      occurredAt: event.occurredAt,
      correlationId: event.correlationId,
      payload: event.payload,
      aggregateVersion: event.aggregateVersion,
      status: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.collection.insertOne(record as Parameters<typeof this.collection.insertOne>[0], { session });
    return record;
  }

  /**
   * Schedules multiple domain events inside an optional MongoDB ClientSession.
   */
  async scheduleMany(events: DomainEvent[], session?: ClientSession): Promise<OutboxEventRecord[]> {
    if (!events.length) return [];
    const now = new Date().toISOString();
    const records: OutboxEventRecord[] = events.map((event) => ({
      id: crypto.randomUUID(),
      eventId: event.eventId,
      type: event.type,
      version: event.version,
      tenantId: event.tenantId,
      occurredAt: event.occurredAt,
      correlationId: event.correlationId,
      payload: event.payload,
      aggregateVersion: event.aggregateVersion,
      status: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    }));

    await this.collection.insertMany(records as Parameters<typeof this.collection.insertMany>[0], { session });
    return records;
  }

  /**
   * Relays pending outbox events through the provided event bus.
   * Automatically backs off on failure and records diagnostic errors.
   */
  async relayPending(
    bus: PublishableEventBus,
    options: RelayOptions = {}
  ): Promise<{ published: number; failed: number }> {
    const batchSize = options.batchSize ?? 50;
    const maxAttempts = options.maxAttempts ?? 5;
    const nowIso = new Date().toISOString();

    // Query pending events or failed events ready for retry
    const query: Filter<OutboxEventRecord> = {
      $or: [
        { status: 'pending' },
        {
          status: 'failed',
          attempts: { $lt: maxAttempts },
          $or: [{ nextAttemptAt: { $exists: false } }, { nextAttemptAt: { $lte: nowIso } }],
        },
      ],
    };

    const pending = (await this.collection
      .find(query)
      .sort({ createdAt: 1 })
      .limit(batchSize)
      .toArray()) as OutboxEventRecord[];

    let publishedCount = 0;
    let failedCount = 0;

    for (const rec of pending) {
      try {
        await bus.publish({
          eventId: rec.eventId,
          type: rec.type,
          version: rec.version,
          tenantId: rec.tenantId,
          occurredAt: rec.occurredAt,
          correlationId: rec.correlationId,
          payload: rec.payload,
          aggregateVersion: rec.aggregateVersion,
        });

        const update: UpdateFilter<OutboxEventRecord> = {
          $set: {
            status: 'published',
            publishedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        };
        await this.collection.updateOne({ id: rec.id } as Filter<OutboxEventRecord>, update);
        publishedCount++;
      } catch (err: unknown) {
        const attempts = rec.attempts + 1;
        const errorMessage = err instanceof Error ? err.message : String(err);
        const backoffMs = Math.min(30000, 1000 * Math.pow(2, attempts));
        const nextAttemptAt = new Date(Date.now() + backoffMs).toISOString();

        const update: UpdateFilter<OutboxEventRecord> = {
          $set: {
            status: attempts >= maxAttempts ? 'failed' : 'pending',
            attempts,
            lastError: errorMessage,
            nextAttemptAt,
            updatedAt: new Date().toISOString(),
          },
        };
        await this.collection.updateOne({ id: rec.id } as Filter<OutboxEventRecord>, update);
        failedCount++;
      }
    }

    return { published: publishedCount, failed: failedCount };
  }

  /**
   * Starts a background polling relay worker.
   */
  startRelayWorker(bus: PublishableEventBus, options: RelayWorkerOptions = {}): void {
    if (this.workerInterval) return;
    const intervalMs = options.intervalMs ?? 1000;

    this.workerInterval = setInterval(async () => {
      if (this.isRelaying) return;
      this.isRelaying = true;
      try {
        await this.relayPending(bus, options);
      } catch (err) {
        console.error('[MongoTransactionalOutbox] Relay error:', err);
      } finally {
        this.isRelaying = false;
      }
    }, intervalMs);
  }

  /**
   * Stops the background relay worker.
   */
  stopRelayWorker(): void {
    if (this.workerInterval) {
      clearInterval(this.workerInterval);
      this.workerInterval = null;
    }
  }

  /**
   * Creates essential indexes for outbox query and relay performance.
   */
  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ status: 1, createdAt: 1 });
    await this.createIndex({ tenantId: 1, type: 1 });
  }
}

