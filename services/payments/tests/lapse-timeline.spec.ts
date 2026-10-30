import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import { MongoSubscriptionRepository } from '../src/infrastructure/mongo-subscription.repository.js';
import { LapseService } from '../src/application/lapse.service.js';
import type { SubscriptionDoc } from '../src/domain/subscription.js';

describe('Dunning & Plan Lapse Timeline (F17, F18)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let repo: MongoSubscriptionRepository;
  let eventBus: FakeEventBus;
  let lapseService: LapseService;

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_lapse');
    repo = new MongoSubscriptionRepository(handle);
    eventBus = new FakeEventBus();
    lapseService = new LapseService(repo, eventBus);
  });

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  it('progresses through D+1, D+3, D+7 dunning during 7-day grace period', async () => {
    const failureDate = new Date('2026-10-01T10:00:00Z');
    const initialSub: SubscriptionDoc = {
      id: 'sub_lapse_1',
      tenantId: 'tenant_lapse_1',
      plan: 'business',
      status: 'past_due',
      interval: 'monthly',
      seats: 10,
      pricePerSeatPaise: 34900,
      currentPeriodStart: new Date('2026-09-01T10:00:00Z'),
      currentPeriodEnd: failureDate,
      gracePeriodEndsAt: new Date(failureDate.getTime() + 7 * 86400000), // D+7
      createdAt: new Date('2026-09-01T10:00:00Z'),
      updatedAt: failureDate,
      metadata: {
        paymentFailedAt: failureDate,
      },
    };
    await repo.save(initialSub);

    // Day 1 (D+1): Grace period active, Dunning Notice 1
    const d1Date = new Date('2026-10-02T10:00:00Z');
    const resD1 = await lapseService.evaluateLapse('tenant_lapse_1', d1Date);
    expect(resD1.status).toBe('grace_period');
    expect(resD1.metadata?.dunningLevel).toBe(1);

    // Day 3 (D+3): Grace period active, Dunning Notice 2
    const d3Date = new Date('2026-10-04T10:00:00Z');
    const resD3 = await lapseService.evaluateLapse('tenant_lapse_1', d3Date);
    expect(resD3.status).toBe('grace_period');
    expect(resD3.metadata?.dunningLevel).toBe(2);

    // Day 7 (D+7): Grace period final day, Dunning Notice 3
    const d7Date = new Date('2026-10-08T09:00:00Z');
    const resD7 = await lapseService.evaluateLapse('tenant_lapse_1', d7Date);
    expect(resD7.status).toBe('grace_period');
    expect(resD7.metadata?.dunningLevel).toBe(3);
  });

  it('transitions to lapsed_grace_ended between Day 8 and Day 30 (cards live, admin banner)', async () => {
    const failureDate = new Date('2026-10-01T10:00:00Z');
    await repo.save({
      id: 'sub_lapse_2',
      tenantId: 'tenant_lapse_2',
      plan: 'starter',
      status: 'grace_period',
      interval: 'monthly',
      seats: 5,
      pricePerSeatPaise: 19900,
      currentPeriodStart: new Date('2026-09-01T10:00:00Z'),
      currentPeriodEnd: failureDate,
      gracePeriodEndsAt: new Date(failureDate.getTime() + 7 * 86400000),
      createdAt: new Date('2026-09-01T10:00:00Z'),
      updatedAt: failureDate,
      metadata: { paymentFailedAt: failureDate, dunningLevel: 3 },
    });

    // Day 15: Grace ended, within 30-day window
    const day15 = new Date('2026-10-16T10:00:00Z');
    const resDay15 = await lapseService.evaluateLapse('tenant_lapse_2', day15);
    expect(resDay15.status).toBe('lapsed_grace_ended');

    // Emitted status changed
    const statusEvt = eventBus.calls.find(
      (c: { args: unknown }) => {
        const args = c.args as { status?: string; event?: { status?: string } } | undefined;
        return (args?.event?.status || args?.status) === 'lapsed_grace_ended';
      }
    );
    expect(statusEvt).toBeDefined();
  });

  it('transitions to lapsed_redirect at Day 31+ without deleting data or releasing Business ID', async () => {
    const failureDate = new Date('2026-10-01T10:00:00Z');
    await repo.save({
      id: 'sub_lapse_3',
      tenantId: 'tenant_lapse_3',
      plan: 'starter',
      status: 'lapsed_grace_ended',
      interval: 'monthly',
      seats: 5,
      pricePerSeatPaise: 19900,
      currentPeriodStart: new Date('2026-09-01T10:00:00Z'),
      currentPeriodEnd: failureDate,
      createdAt: new Date('2026-09-01T10:00:00Z'),
      updatedAt: failureDate,
      metadata: { paymentFailedAt: failureDate },
    });

    // Day 32 (31+ days after failure)
    const day32 = new Date('2026-11-02T10:00:00Z');
    const resDay32 = await lapseService.evaluateLapse('tenant_lapse_3', day32);
    expect(resDay32.status).toBe('lapsed_redirect');

    // Data must remain completely intact
    const sub = await repo.findById('sub_lapse_3');
    expect(sub).toBeDefined();
    expect(sub?.seats).toBe(5);
    expect(sub?.plan).toBe('starter');
  });

  it('restores immediately to active status upon successful renewal', async () => {
    const failureDate = new Date('2026-10-01T10:00:00Z');
    await repo.save({
      id: 'sub_lapse_4',
      tenantId: 'tenant_lapse_4',
      plan: 'business',
      status: 'lapsed_redirect',
      interval: 'monthly',
      seats: 10,
      pricePerSeatPaise: 34900,
      currentPeriodStart: new Date('2026-09-01T10:00:00Z'),
      currentPeriodEnd: failureDate,
      createdAt: new Date('2026-09-01T10:00:00Z'),
      updatedAt: failureDate,
      metadata: { paymentFailedAt: failureDate },
    });

    const restored = await lapseService.restoreSubscription('tenant_lapse_4');
    expect(restored.status).toBe('active');
    expect(restored.metadata?.dunningLevel).toBe(0);
    expect(restored.metadata?.paymentFailedAt).toBeUndefined();

    // Verify event emitted
    const restoreEvt = eventBus.calls.find(
      (c: { args: unknown }) => {
        const args = c.args as { status?: string; event?: { status?: string } } | undefined;
        return (args?.event?.status || args?.status) === 'active';
      }
    );
    expect(restoreEvt).toBeDefined();
  });
});
