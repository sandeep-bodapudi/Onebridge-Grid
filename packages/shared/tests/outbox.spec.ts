import '../../../tests/setup-mongo.ts';
import { describe, it, beforeAll, afterAll, expect, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  connectMongo,
  MongoConnectionHandle,
  MongoTransactionalOutbox,
  InMemoryEventBus,
  type DomainEvent,
} from '../src/index.js';

describe('Transactional Outbox Pattern (Milestone 9 / Handshake Resiliency)', () => {
  let mongod: MongoMemoryServer | null = null;
  let handle: MongoConnectionHandle;

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI;
    if (uri) {
      handle = await connectMongo(uri);
    } else {
      try {
        // Try connecting to default local dev mongo first if running
        handle = await connectMongo('mongodb://127.0.0.1:27017/onebridge_outbox_test');
      } catch {
        mongod = await MongoMemoryServer.create();
        handle = await connectMongo(mongod.getUri());
      }
    }
  }, 60000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  const sampleEvent1: DomainEvent = {
    eventId: 'evt-001',
    type: 'subscription.created',
    version: '1.0.0',
    tenantId: '01M4NHCCY9NMYMSKFVK51DN4F9',
    occurredAt: new Date().toISOString(),
    correlationId: 'corr-001',
    aggregateVersion: 1,
    payload: {
      plan: 'business',
      seats: 25,
      interval: 'yearly',
    },
  };

  const sampleEvent2: DomainEvent = {
    eventId: 'evt-002',
    type: 'seat.assigned',
    version: '1.0.0',
    tenantId: '01M4NHCCY9NMYMSKFVK51DN4F9',
    occurredAt: new Date().toISOString(),
    correlationId: 'corr-002',
    aggregateVersion: 2,
    payload: {
      seatId: 'seat-101',
      personId: 'person-202',
    },
  };

  it('schedules domain events with pending status and records envelope properties', async () => {
    const outbox = new MongoTransactionalOutbox(handle);
    await outbox.createIndexes();

    const record = await outbox.schedule(sampleEvent1);

    expect(record.id).toBeDefined();
    expect(record.eventId).toBe('evt-001');
    expect(record.type).toBe('subscription.created');
    expect(record.tenantId).toBe('01M4NHCCY9NMYMSKFVK51DN4F9');
    expect(record.status).toBe('pending');
    expect(record.attempts).toBe(0);
    expect(record.payload).toEqual({
      plan: 'business',
      seats: 25,
      interval: 'yearly',
    });

    const retrieved = await outbox.findOne({ id: record.id });
    expect(retrieved).not.toBeNull();
    expect(retrieved?.status).toBe('pending');
  });

  it('schedules multiple events atomically using scheduleMany', async () => {
    const outbox = new MongoTransactionalOutbox(handle);
    const records = await outbox.scheduleMany([sampleEvent1, sampleEvent2]);

    expect(records).toHaveLength(2);
    expect(records[0].eventId).toBe('evt-001');
    expect(records[1].eventId).toBe('evt-002');
  });

  it('relays pending events through event bus and marks them published', async () => {
    const outbox = new MongoTransactionalOutbox(handle);
    const eventBus = new InMemoryEventBus();

    // Subscribe a handler to observe dispatch
    const receivedEvents: DomainEvent[] = [];
    eventBus.subscribe('subscription.created', (e) => {
      receivedEvents.push(e);
    });

    // Schedule new unique event
    const freshEvent: DomainEvent = {
      ...sampleEvent1,
      eventId: 'evt-relay-001',
      type: 'subscription.created',
    };
    const scheduled = await outbox.schedule(freshEvent);

    // Relay pending
    const result = await outbox.relayPending(eventBus, { batchSize: 10 });
    expect(result.published).toBeGreaterThanOrEqual(1);

    // Verify subscriber received the event
    expect(receivedEvents.some((e) => e.eventId === 'evt-relay-001')).toBe(true);

    // Verify status updated to 'published' with timestamp
    const updatedRecord = await outbox.findOne({ id: scheduled.id });
    expect(updatedRecord?.status).toBe('published');
    expect(updatedRecord?.publishedAt).toBeDefined();

    // Second relay invocation is idempotent (does not re-publish already published events)
    const secondRelay = await outbox.relayPending(eventBus, { batchSize: 10 });
    expect(secondRelay.published).toBe(0);
    const countPublishedAgain = receivedEvents.filter((e) => e.eventId === 'evt-relay-001').length;
    expect(countPublishedAgain).toBe(1);
  });

  it('handles publishing errors by recording diagnostic failure and exponential backoff', async () => {
    const outbox = new MongoTransactionalOutbox(handle);

    // Fake failing event bus
    const failingBus = {
      publish: vi.fn().mockRejectedValue(new Error('Connection to message broker timed out')),
    };

    const failingEvent: DomainEvent = {
      ...sampleEvent1,
      eventId: 'evt-fail-001',
      type: 'lead.created',
    };
    const scheduled = await outbox.schedule(failingEvent);

    // First relay attempt fails
    const result1 = await outbox.relayPending(failingBus, { maxAttempts: 3 });
    expect(result1.failed).toBeGreaterThanOrEqual(1);

    const afterFirstFail = await outbox.findOne({ id: scheduled.id });
    expect(afterFirstFail?.status).toBe('pending');
    expect(afterFirstFail?.attempts).toBe(1);
    expect(afterFirstFail?.lastError).toContain('Connection to message broker timed out');
    expect(afterFirstFail?.nextAttemptAt).toBeDefined();

    // Directly simulate max attempts exceeded
    await outbox.updateOne(
      { id: scheduled.id },
      { $set: { attempts: 2 } }
    );

    const result2 = await outbox.relayPending(failingBus, { maxAttempts: 3 });
    expect(result2.failed).toBeGreaterThanOrEqual(1);

    const afterMaxFails = await outbox.findOne({ id: scheduled.id });
    expect(afterMaxFails?.status).toBe('failed');
    expect(afterMaxFails?.attempts).toBe(3);
  });

  it('starts and stops background relay worker interval cleanly', async () => {
    const outbox = new MongoTransactionalOutbox(handle);
    const bus = new InMemoryEventBus();

    const freshEvent: DomainEvent = {
      ...sampleEvent1,
      eventId: 'evt-worker-001',
    };
    const scheduled = await outbox.schedule(freshEvent);

    outbox.startRelayWorker(bus, { intervalMs: 50 });

    // Wait for worker tick
    await new Promise((resolve) => setTimeout(resolve, 150));

    outbox.stopRelayWorker();

    const processed = await outbox.findOne({ id: scheduled.id });
    expect(processed?.status).toBe('published');
  });
});

