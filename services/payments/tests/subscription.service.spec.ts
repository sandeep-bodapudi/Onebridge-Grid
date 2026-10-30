import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import { MongoSubscriptionRepository } from '../src/infrastructure/mongo-subscription.repository.js';
import { SubscriptionService } from '../src/application/subscription.service.js';
import { FakePaymentGateway } from '../src/infrastructure/fake-payment-gateway.js';

describe('SubscriptionService (F17)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let repo: MongoSubscriptionRepository;
  let gateway: FakePaymentGateway;
  let eventBus: FakeEventBus;
  let service: SubscriptionService;

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments');
    repo = new MongoSubscriptionRepository(handle);
    gateway = new FakePaymentGateway();
    eventBus = new FakeEventBus();
    service = new SubscriptionService(repo, gateway, eventBus);
  });

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  it('creates starter subscription validating seat bounds (1-25 seats)', async () => {
    const sub = await service.createSubscription('tenant_1', {
      plan: 'starter',
      interval: 'monthly',
      seats: 5,
      customerEmail: 'owner@tenant1.com',
    });

    expect(sub.id).toBeDefined();
    expect(sub.tenantId).toBe('tenant_1');
    expect(sub.plan).toBe('starter');
    expect(sub.seats).toBe(5);
    expect(sub.status).toBe('created');
    expect(sub.gatewaySubscriptionId).toBeDefined();
    expect(sub.pricePerSeatPaise).toBe(19900); // ₹199

    // Rejects invalid seats for Starter (e.g. 0 seats or 30 seats)
    await expect(
      service.createSubscription('tenant_1', {
        plan: 'starter',
        interval: 'monthly',
        seats: 0,
      })
    ).rejects.toThrow(/Seats must be between 1 and 25 for Starter/);

    await expect(
      service.createSubscription('tenant_1', {
        plan: 'starter',
        interval: 'monthly',
        seats: 30,
      })
    ).rejects.toThrow(/Seats must be between 1 and 25 for Starter/);
  });

  it('creates business subscription validating seat bounds (10-1000 seats)', async () => {
    const sub = await service.createSubscription('tenant_2', {
      plan: 'business',
      interval: 'annual',
      seats: 50,
    });

    expect(sub.plan).toBe('business');
    expect(sub.seats).toBe(50);
    expect(sub.pricePerSeatPaise).toBe(27900); // Annual rate ₹279

    await expect(
      service.createSubscription('tenant_2', {
        plan: 'business',
        interval: 'annual',
        seats: 5, // < 10 seats
      })
    ).rejects.toThrow(/Seats must be between 10 and 1000 for Business/);
  });

  it('calculates proration when updating seat count mid-cycle', async () => {
    const sub = await service.createSubscription('tenant_3', {
      plan: 'starter',
      interval: 'monthly',
      seats: 5,
    });
    // simulate activation
    await repo.updateStatus(sub.id, 'active');

    const result = await service.updateSeats('tenant_3', sub.id, 10, {
      simulatedDaysRemaining: 15,
      simulatedDaysInCycle: 30,
    });

    expect(result.subscription.seats).toBe(10);
    expect(result.proration.additionalSeats).toBe(5);
    expect(result.proration.chargePaise).toBe(49750); // 5 * 19900 * (15/30) = 49,750 paise
    expect(result.proration.refundPaise).toBe(0);

    // Emitted plan_limits.changed event
    const planLimitsEvent = eventBus.calls.find(
      (c: { args: unknown }) => {
        const args = c.args as { type?: string; event?: { type?: string } } | undefined;
        return args?.event?.type === 'plan_limits.changed' || args?.type === 'plan_limits.changed';
      }
    );
    expect(planLimitsEvent).toBeDefined();
  });

  it('marks over-limit seats as read-only upon downgrade without deleting data', async () => {
    const sub = await service.createSubscription('tenant_4', {
      plan: 'starter',
      interval: 'monthly',
      seats: 20,
    });
    await repo.updateStatus(sub.id, 'active');

    // Downgrade to 5 seats
    const result = await service.updateSeats('tenant_4', sub.id, 5, {
      simulatedDaysRemaining: 10,
      simulatedDaysInCycle: 30,
    });

    expect(result.subscription.seats).toBe(5);
    expect(result.proration.additionalSeats).toBe(-15);
    expect(result.proration.refundPaise).toBe(99500); // 15 * 19900 * (10/30) = 99,500 paise
    expect(result.subscription.metadata?.overLimitReadOnlySeats).toBe(15);
  });
});
