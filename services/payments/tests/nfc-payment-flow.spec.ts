import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { InMemoryEventBus, connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import { MongoNfcOrderRepository } from '../src/infrastructure/mongo-nfc-order.repository.js';
import { MongoInvoiceCounterRepository } from '../src/infrastructure/mongo-invoice-counter.repository.js';
import { MongoInvoiceRepository } from '../src/infrastructure/mongo-invoice.repository.js';
import { MongoSubscriptionRepository } from '../src/infrastructure/mongo-subscription.repository.js';
import { MongoTransactionRepository } from '../src/infrastructure/mongo-transaction.repository.js';
import { FakePaymentGateway } from '../src/infrastructure/fake-payment-gateway.js';
import { NfcOrderService } from '../src/application/nfc-order.service.js';
import { InvoiceService } from '../src/application/invoice.service.js';
import { WebhookService } from '../src/application/webhook.service.js';

describe('F19/F20 Proof Approval Handshake & Payment Flow Integration', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let orderRepo: MongoNfcOrderRepository;
  let counterRepo: MongoInvoiceCounterRepository;
  let invoiceRepo: MongoInvoiceRepository;
  let subRepo: MongoSubscriptionRepository;
  let txRepo: MongoTransactionRepository;
  let gateway: FakePaymentGateway;
  let eventBus: InMemoryEventBus;
  let orderService: NfcOrderService;
  let invoiceService: InvoiceService;
  let webhookService: WebhookService;

  const webhookSecret = 'whsec_test_secret_12345';

  beforeEach(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_flow');

    orderRepo = new MongoNfcOrderRepository(handle);
    counterRepo = new MongoInvoiceCounterRepository(handle);
    invoiceRepo = new MongoInvoiceRepository(handle);
    subRepo = new MongoSubscriptionRepository(handle);
    txRepo = new MongoTransactionRepository(handle);
    gateway = new FakePaymentGateway();
    eventBus = new InMemoryEventBus();

    invoiceService = new InvoiceService(invoiceRepo, counterRepo, eventBus);
    orderService = new NfcOrderService(orderRepo, counterRepo, eventBus, undefined, gateway);
    webhookService = new WebhookService(
      subRepo,
      txRepo,
      gateway,
      eventBus,
      webhookSecret,
      orderService,
      invoiceService
    );
  });

  afterEach(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  const validAddress = {
    line1: 'OneBridge Campus, Electronic City',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560100',
    recipientName: 'Aarav Sharma',
    phone: '+919876543210',
  };

  it('enforces strict proof approval gate, payment webhook capture, and automatic GST invoice issuance', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('nfc.order_status_changed', async (e) => publishedEvents.push(e));
    eventBus.subscribe('invoice.issued', async (e) => publishedEvents.push(e));

    // 1. Place order
    const order = await orderService.createOrder('tenant-flow', {
      items: [
        {
          seatId: 'seat-1',
          cardId: 'card-1',
          material: 'pvc',
          family: 'small_business',
          proofId: 'proof-1',
          proofHash: '1'.repeat(64),
        },
      ],
      shippingAddress: validAddress,
    });

    expect(order.status).toBe('placed');

    // 2. Cannot checkout before proof approval
    await expect(orderService.checkoutOrder('tenant-flow', order.id)).rejects.toThrowError(
      /Order cannot be paid before proof approval/
    );

    // 3. Approve proof
    const approved = await orderService.approveOrderProofs('tenant-flow', order.id);
    expect(approved.status).toBe('proof_approved');

    // 4. Checkout order
    const checkout = await orderService.checkoutOrder('tenant-flow', order.id);
    expect(checkout.razorpayOrderId).toBeDefined();

    // 5. Send Razorpay payment webhook (payment.captured)
    const webhookPayload = {
      entity: 'event',
      event: 'payment.captured',
      id: 'evt_nfc_pay_1',
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: {
            id: 'pay_nfc_123',
            amount: order.totalPaise,
            currency: 'INR',
            order_id: checkout.razorpayOrderId,
            notes: {
              orderId: order.id,
              tenantId: 'tenant-flow',
              type: 'nfc_order',
            },
          },
        },
      },
    };

    const rawBody = JSON.stringify(webhookPayload);
    const signature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    const result = await webhookService.handleWebhook(rawBody, signature);
    expect(result.status).toBe('processed');

    // 6. Verify order transitioned to 'printing' with invoiceId
    const updatedOrder = await orderService.getOrderById('tenant-flow', order.id);
    expect(updatedOrder.status).toBe('printing');
    expect(updatedOrder.razorpayPaymentId).toBe('pay_nfc_123');
    expect(updatedOrder.invoiceId).toBeDefined();

    // 7. Verify GST invoice was issued
    const invoice = await invoiceRepo.findById(updatedOrder.invoiceId!);
    expect(invoice).not.toBeNull();
    expect(invoice?.customerName).toBe('Aarav Sharma');
    expect(invoice?.status).toBe('paid');
    expect(invoice?.items[0].hsnSac).toBe('852352');

    // 8. Test webhook idempotency
    const dupResult = await webhookService.handleWebhook(rawBody, signature);
    expect(dupResult.status).toBe('duplicate');
  });
});
