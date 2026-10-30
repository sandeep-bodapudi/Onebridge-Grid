import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import crypto from 'node:crypto';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import { MongoSubscriptionRepository } from '../src/infrastructure/mongo-subscription.repository.js';
import { MongoTransactionRepository } from '../src/infrastructure/mongo-transaction.repository.js';
import { WebhookService } from '../src/application/webhook.service.js';
import { FakePaymentGateway } from '../src/infrastructure/fake-payment-gateway.js';

describe('Razorpay Webhook Ingestion (F17)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let subRepo: MongoSubscriptionRepository;
  let txRepo: MongoTransactionRepository;
  let gateway: FakePaymentGateway;
  let eventBus: FakeEventBus;
  let webhookService: WebhookService;
  const webhookSecret = 'test_webhook_secret_key';

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_webhook');
    subRepo = new MongoSubscriptionRepository(handle);
    txRepo = new MongoTransactionRepository(handle);
    gateway = new FakePaymentGateway();
    eventBus = new FakeEventBus();
    webhookService = new WebhookService(subRepo, txRepo, gateway, eventBus, webhookSecret);
  });

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  function signPayload(body: string): string {
    return crypto.createHmac('sha256', webhookSecret).update(body).digest('hex');
  }

  it('rejects webhooks with invalid signatures', async () => {
    const rawBody = JSON.stringify({ event: 'subscription.activated' });
    await expect(
      webhookService.handleWebhook(rawBody, 'invalid_sig')
    ).rejects.toThrow(/Invalid webhook signature/);
  });

  it('deduplicates webhooks idempotently using event id', async () => {
    // Seed subscription
    await subRepo.save({
      id: 'sub_test_1',
      tenantId: 'tenant_wh_1',
      gatewaySubscriptionId: 'sub_rzp_123',
      plan: 'starter',
      status: 'created',
      interval: 'monthly',
      seats: 5,
      pricePerSeatPaise: 19900,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const payloadObj = {
      entity: 'event',
      account_id: 'acc_123',
      event: 'subscription.activated',
      contains: ['subscription'],
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        subscription: {
          entity: {
            id: 'sub_rzp_123',
            plan_id: 'plan_starter',
            status: 'active',
            current_start: Math.floor(Date.now() / 1000),
            current_end: Math.floor(Date.now() / 1000) + 30 * 86400,
            quantity: 5,
            notes: { tenantId: 'tenant_wh_1' },
          },
        },
      },
    };

    const rawBody = JSON.stringify(payloadObj);
    const signature = signPayload(rawBody);

    // First ingestion -> processed
    const res1 = await webhookService.handleWebhook(rawBody, signature, 'event_dedup_001');
    expect(res1.status).toBe('processed');

    const updatedSub = await subRepo.findById('sub_test_1');
    expect(updatedSub?.status).toBe('active');

    // Second ingestion with same event ID -> deduplicated, no duplicate processing
    const res2 = await webhookService.handleWebhook(rawBody, signature, 'event_dedup_001');
    expect(res2.status).toBe('duplicate');
  });

  it('rejects out-of-order events where event timestamp is older than subscription updatedAt', async () => {
    const now = Date.now();
    await subRepo.save({
      id: 'sub_test_ooo',
      tenantId: 'tenant_wh_2',
      gatewaySubscriptionId: 'sub_rzp_ooo',
      plan: 'business',
      status: 'active',
      interval: 'monthly',
      seats: 10,
      pricePerSeatPaise: 34900,
      currentPeriodStart: new Date(now),
      currentPeriodEnd: new Date(now + 30 * 86400000),
      createdAt: new Date(now - 100000),
      updatedAt: new Date(now), // current state timestamp
    });

    // Old event from 5 minutes ago
    const oldPayload = {
      entity: 'event',
      event: 'subscription.authenticated',
      created_at: Math.floor((now - 300000) / 1000),
      payload: {
        subscription: {
          entity: {
            id: 'sub_rzp_ooo',
            status: 'authenticated',
            notes: { tenantId: 'tenant_wh_2' },
          },
        },
      },
    };

    const rawBody = JSON.stringify(oldPayload);
    const signature = signPayload(rawBody);

    const res = await webhookService.handleWebhook(rawBody, signature, 'event_ooo_002');
    expect(res.status).toBe('ignored_out_of_order');

    const sub = await subRepo.findById('sub_test_ooo');
    expect(sub?.status).toBe('active'); // unchanged
  });

  it('publishes subscription.status_changed domain event upon status change', async () => {
    await subRepo.save({
      id: 'sub_test_evt',
      tenantId: 'tenant_wh_3',
      gatewaySubscriptionId: 'sub_rzp_evt',
      plan: 'starter',
      status: 'created',
      interval: 'monthly',
      seats: 5,
      pricePerSeatPaise: 19900,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const payload = {
      entity: 'event',
      event: 'subscription.charged',
      created_at: Math.floor(Date.now() / 1000) + 10,
      payload: {
        subscription: {
          entity: {
            id: 'sub_rzp_evt',
            status: 'active',
            current_start: Math.floor(Date.now() / 1000),
            current_end: Math.floor(Date.now() / 1000) + 30 * 86400,
            notes: { tenantId: 'tenant_wh_3' },
          },
        },
      },
    };

    const rawBody = JSON.stringify(payload);
    const signature = signPayload(rawBody);

    await webhookService.handleWebhook(rawBody, signature, 'event_evt_003');

    const statusChangedEvent = eventBus.calls.find((c: { args: unknown }) => {
      const args = c.args as { type?: string; event?: { type?: string } } | undefined;
      return (
        args?.event?.type === 'subscription.status_changed' ||
        args?.type === 'subscription.status_changed'
      );
    });
    expect(statusChangedEvent).toBeDefined();
    const eventPayload =
      (statusChangedEvent?.args as { event?: { tenantId?: string; status?: string }; tenantId?: string; status?: string })?.event ||
      (statusChangedEvent?.args as { tenantId?: string; status?: string });
    expect(eventPayload?.tenantId).toBe('tenant_wh_3');
    expect(eventPayload?.status).toBe('active');
  });
});
