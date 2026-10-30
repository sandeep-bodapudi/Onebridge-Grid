import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { InMemoryEventBus, connectMongo, MongoConnectionHandle, disconnectMongo } from '@onebridge/shared';
import { MongoNfcOrderRepository } from '../src/infrastructure/mongo-nfc-order.repository.js';
import { MongoInvoiceCounterRepository } from '../src/infrastructure/mongo-invoice-counter.repository.js';
import { NfcOrderService, CreateNfcOrderInput } from '../src/application/nfc-order.service.js';

describe('F19 NFC Order Service & Volume Discounts Integration', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let orderRepo: MongoNfcOrderRepository;
  let counterRepo: MongoInvoiceCounterRepository;
  let eventBus: InMemoryEventBus;
  let orderService: NfcOrderService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments');

    orderRepo = new MongoNfcOrderRepository(handle);
    counterRepo = new MongoInvoiceCounterRepository(handle);
    eventBus = new InMemoryEventBus();

    // Mock seat validator that marks 'seat-offboarded' and 'seat-vacant' as invalid
    const seatValidator = async (tenantId: string, seatId: string) => {
      if (seatId.includes('vacant') || seatId.includes('offboarded')) {
        return false;
      }
      return true;
    };

    orderService = new NfcOrderService(orderRepo, counterRepo, eventBus, seatValidator);
  }, 120000);

  afterAll(async () => {
    await disconnectMongo();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('nfc_orders').deleteMany({});
    await handle._getInternalDb().collection('invoice_counters').deleteMany({});
  });

  const validAddress = {
    line1: 'OneBridge Tower, Level 4, Outer Ring Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
    recipientName: 'Sandeep Bodapudi',
    phone: '+919876543210',
  };

  it('places an NFC card order with sequential order number and 18% GST', async () => {
    const input: CreateNfcOrderInput = {
      items: [
        {
          seatId: 'seat-101',
          cardId: 'card-201',
          material: 'pvc',
          family: 'small_business',
          proofId: 'proof-301',
          proofHash: 'a'.repeat(64),
        },
      ],
      shippingAddress: validAddress,
    };

    const order = await orderService.createOrder('tenant-abc', input);

    expect(order.id).toBeDefined();
    expect(order.orderNumber).toMatch(/^OB-NFC-\d{4}-\d{5}$/);
    expect(order.orderNumber).toContain('-00001');
    expect(order.status).toBe('placed');
    expect(order.subtotalPaise).toBe(59900); // 1 PVC = ₹599
    expect(order.discountPaise).toBe(0);
    expect(order.taxPaise).toBe(10782); // 18% GST
    expect(order.totalPaise).toBe(70682);
    expect(order.items.length).toBe(1);
    expect(order.items[0].proofId).toBe('proof-301');
  });

  it('applies 10% volume discount for order with 50 cards', async () => {
    const items = Array.from({ length: 50 }, (_, i) => ({
      seatId: `seat-${i + 1}`,
      cardId: `card-${i + 1}`,
      material: 'pvc' as const,
      family: 'medium_employee' as const,
      proofId: `proof-${i + 1}`,
      proofHash: 'b'.repeat(64),
    }));

    const order = await orderService.createOrder('tenant-abc', {
      items,
      shippingAddress: validAddress,
    });

    expect(order.items.length).toBe(50);
    expect(order.subtotalPaise).toBe(50 * 59900); // 2,995,000 paise
    expect(order.discountPaise).toBe(299500); // 10% discount
    expect(order.taxPaise).toBe(Math.round((2995000 - 299500) * 0.18)); // 485,190 paise
    expect(order.totalPaise).toBe(2995000 - 299500 + 485190); // 3,180,690 paise
  });

  it('rejects order containing vacant or offboarded seats', async () => {
    const input: CreateNfcOrderInput = {
      items: [
        {
          seatId: 'seat-vacant-999',
          cardId: 'card-999',
          material: 'pvc',
          family: 'small_business',
          proofId: 'proof-999',
          proofHash: 'c'.repeat(64),
        },
      ],
      shippingAddress: validAddress,
    };

    await expect(orderService.createOrder('tenant-abc', input)).rejects.toThrowError(
      /Seat "seat-vacant-999" is vacant or employee is offboarded/
    );
  });

  it('rejects order with zero items', async () => {
    await expect(
      orderService.createOrder('tenant-abc', {
        items: [],
        shippingAddress: validAddress,
      })
    ).rejects.toThrowError(/Order must contain at least one card item/);
  });

  it('approves order proofs and transitions status from placed to proof_approved', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('nfc.order_status_changed', async (e) => {
      publishedEvents.push(e);
    });

    const order = await orderService.createOrder('tenant-abc', {
      items: [
        {
          seatId: 'seat-1',
          cardId: 'card-1',
          material: 'pvc',
          family: 'small_business',
          proofId: 'proof-1',
          proofHash: 'd'.repeat(64),
        },
      ],
      shippingAddress: validAddress,
    });

    expect(order.status).toBe('placed');

    const approvedOrder = await orderService.approveOrderProofs('tenant-abc', order.id);
    expect(approvedOrder.status).toBe('proof_approved');

    // Verify status changed domain event emitted
    expect(publishedEvents.length).toBe(2); // 1 placed + 1 proof_approved
    expect(publishedEvents[1].payload.status).toBe('proof_approved');
  });

  it('enforces strict proof approval invariant before payment checkout', async () => {
    const order = await orderService.createOrder('tenant-abc', {
      items: [
        {
          seatId: 'seat-1',
          cardId: 'card-1',
          material: 'pvc',
          family: 'small_business',
          proofId: 'proof-1',
          proofHash: 'e'.repeat(64),
        },
      ],
      shippingAddress: validAddress,
    });

    // Attempt checkout when order is in 'placed' status (not yet approved)
    await expect(orderService.checkoutOrder('tenant-abc', order.id)).rejects.toThrowError(
      /Order cannot be paid before proof approval/
    );

    // Approve proof
    await orderService.approveOrderProofs('tenant-abc', order.id);

    // Checkout succeeds after proof approval
    const checkoutResult = await orderService.checkoutOrder('tenant-abc', order.id);
    expect(checkoutResult.order.id).toBe(order.id);
    expect(checkoutResult.order.status).toBe('proof_approved');
    expect(checkoutResult.razorpayOrderId).toBeDefined();
  });
});
