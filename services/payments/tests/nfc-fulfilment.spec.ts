import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { InMemoryEventBus, connectMongo, MongoConnectionHandle, disconnectMongo } from '@onebridge/shared';
import { MongoNfcOrderRepository } from '../src/infrastructure/mongo-nfc-order.repository.js';
import { MongoInvoiceCounterRepository } from '../src/infrastructure/mongo-invoice-counter.repository.js';
import { NfcOrderService } from '../src/application/nfc-order.service.js';
import type { NfcOrderDoc } from '../src/domain/nfc-order.js';

describe('F25 NFC Fulfilment Queue, QC Checklist & Courier Dispatch', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let orderRepo: MongoNfcOrderRepository;
  let counterRepo: MongoInvoiceCounterRepository;
  let eventBus: InMemoryEventBus;
  let orderService: NfcOrderService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_fulfilment');

    orderRepo = new MongoNfcOrderRepository(handle);
    counterRepo = new MongoInvoiceCounterRepository(handle);
    eventBus = new InMemoryEventBus();
    orderService = new NfcOrderService(orderRepo, counterRepo, eventBus);
  }, 120000);

  afterAll(async () => {
    await disconnectMongo();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('nfc_orders').deleteMany({});
  });

  const sampleOrder: NfcOrderDoc = {
    id: 'ord-fulfil-1',
    tenantId: 'tenant-100',
    orderNumber: 'OB-NFC-2627-00042',
    items: [
      {
        seatId: 'seat-1',
        cardId: 'card-1',
        material: 'pvc',
        family: 'small_business',
        proofId: 'prf-1',
        proofHash: 'a'.repeat(64),
        unitPricePaise: 59900,
      },
      {
        seatId: 'seat-2',
        cardId: 'card-2',
        material: 'wood',
        family: 'owner_leadership',
        proofId: 'prf-2',
        proofHash: 'b'.repeat(64),
        unitPricePaise: 99900,
      },
    ],
    subtotalPaise: 159800,
    discountPaise: 0,
    taxPaise: 28764,
    totalPaise: 188564,
    shippingAddress: {
      line1: '45 MG Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      recipientName: 'Aarav Sharma',
      phone: '+919876543210',
    },
    status: 'printing',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  it('lists orders in ops fulfilment queue and filters by status', async () => {
    await orderRepo.create(sampleOrder);
    await orderRepo.create({
      ...sampleOrder,
      id: 'ord-fulfil-2',
      orderNumber: 'OB-NFC-2627-00043',
      status: 'dispatched',
    });

    const printingQueue = await orderService.listOpsOrders('printing');
    expect(printingQueue.total).toBe(1);
    expect(printingQueue.items[0].orderNumber).toBe('OB-NFC-2627-00042');

    const allQueue = await orderService.listOpsOrders();
    expect(allQueue.total).toBe(2);
  });

  it('assigns print vendor to order', async () => {
    await orderRepo.create({ ...sampleOrder, status: 'proof_approved' });

    const updated = await orderService.assignVendor('ord-fulfil-1', 'PrintHub India', 'Batch #12 priority');
    expect(updated.vendor?.vendorName).toBe('PrintHub India');
    expect(updated.vendor?.notes).toBe('Batch #12 priority');
    expect(updated.vendor?.assignedAt).toBeDefined();
    expect(updated.status).toBe('printing');
  });

  it('exports NDEF encoding batch data for the order', async () => {
    await orderRepo.create(sampleOrder);

    const batch = await orderService.exportEncodingBatch('ord-fulfil-1');
    expect(batch.orderNumber).toBe('OB-NFC-2627-00042');
    expect(batch.totalCards).toBe(2);
    expect(batch.items[0].ndefUrl).toBe('https://obg.in/r/card-1');
    expect(batch.items[0].material).toBe('pvc');
    expect(batch.items[1].ndefUrl).toBe('https://obg.in/r/card-2');
    expect(batch.items[1].material).toBe('wood');
  });

  it('records QC checklist: fails if any check is unchecked, passes and transitions to qc when all pass', async () => {
    await orderRepo.create(sampleOrder);

    // Partial QC failure
    const failedQc = await orderService.recordQualityCheck('ord-fulfil-1', {
      checkedBy: 'qc-inspector-raj',
      visualInspection: true,
      nfcChipRead: false,
      qrScanTest: true,
      notes: 'NFC chip on wood card was unreadable',
    });

    expect(failedQc.qc?.passed).toBe(false);
    expect(failedQc.status).toBe('printing'); // Does not advance

    // Successful QC pass
    const passedQc = await orderService.recordQualityCheck('ord-fulfil-1', {
      checkedBy: 'qc-inspector-raj',
      visualInspection: true,
      nfcChipRead: true,
      qrScanTest: true,
      notes: 'Re-encoded wood chip, all 2 cards verified OK',
    });

    expect(passedQc.qc?.passed).toBe(true);
    expect(passedQc.status).toBe('qc');
  });

  it('dispatches order with courier and tracking number, transitions status and emits domain event', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('nfc.order_status_changed', async (e) => publishedEvents.push(e));

    await orderRepo.create({ ...sampleOrder, status: 'qc' });

    const dispatched = await orderService.dispatchOrder('ord-fulfil-1', {
      courier: 'Blue Dart',
      trackingNumber: 'BLUEDART-88990011',
      awbUrl: 'https://track.bluedart.com/88990011',
      dispatchedBy: 'ops-dispatch-lead',
    });

    expect(dispatched.status).toBe('dispatched');
    expect(dispatched.dispatchedAt).toBeDefined();
    expect(dispatched.tracking?.courier).toBe('Blue Dart');
    expect(dispatched.tracking?.trackingNumber).toBe('BLUEDART-88990011');
    expect(dispatched.tracking?.awbUrl).toBe('https://track.bluedart.com/88990011');

    // Verify domain event
    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('nfc.order_status_changed');
    expect(publishedEvents[0].payload.status).toBe('dispatched');
    expect(publishedEvents[0].payload.trackingNumber).toBe('BLUEDART-88990011');
  });

  it('marks order delivered and emits domain event', async () => {
    const publishedEvents: { type: string; payload: Record<string, unknown> }[] = [];
    eventBus.subscribe('nfc.order_status_changed', async (e) => publishedEvents.push(e));

    await orderRepo.create({ ...sampleOrder, status: 'dispatched' });

    const delivered = await orderService.markDelivered('ord-fulfil-1');
    expect(delivered.status).toBe('delivered');
    expect(delivered.deliveredAt).toBeDefined();

    expect(publishedEvents.length).toBe(1);
    expect(publishedEvents[0].type).toBe('nfc.order_status_changed');
    expect(publishedEvents[0].payload.status).toBe('delivered');
  });
});
