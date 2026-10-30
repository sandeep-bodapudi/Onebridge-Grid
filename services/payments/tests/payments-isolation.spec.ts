import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  connectMongo,
  MongoConnectionHandle,
  TenantContext,
  InMemoryEventBus,
} from '@onebridge/shared';
import { MongoSubscriptionRepository } from '../src/infrastructure/mongo-subscription.repository.js';
import { MongoTransactionRepository } from '../src/infrastructure/mongo-transaction.repository.js';
import { MongoInvoiceRepository } from '../src/infrastructure/mongo-invoice.repository.js';
import { MongoInvoiceCounterRepository } from '../src/infrastructure/mongo-invoice-counter.repository.js';
import { SubscriptionService } from '../src/application/subscription.service.js';
import { InvoiceService } from '../src/application/invoice.service.js';
import { FakePaymentGateway } from '../src/infrastructure/fake-payment-gateway.js';

describe('Cross-Tenant Isolation Tests: Payments Service (AGENTS.md Section 3)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let subRepo: MongoSubscriptionRepository;
  let txRepo: MongoTransactionRepository;
  let invRepo: MongoInvoiceRepository;
  let counterRepo: MongoInvoiceCounterRepository;
  let subService: SubscriptionService;
  let invService: InvoiceService;
  let gateway: FakePaymentGateway;
  let eventBus: InMemoryEventBus;

  const TENANT_A = '01JACTENANTA00000000000000';
  const TENANT_B = '01JACTENANTB00000000000000';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_isolation');
    subRepo = new MongoSubscriptionRepository(handle);
    txRepo = new MongoTransactionRepository(handle);
    invRepo = new MongoInvoiceRepository(handle);
    counterRepo = new MongoInvoiceCounterRepository(handle);
    gateway = new FakePaymentGateway();
    eventBus = new InMemoryEventBus();

    subService = new SubscriptionService(subRepo, gateway, eventBus);
    invService = new InvoiceService(invRepo, counterRepo, eventBus);
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('subscriptions').deleteMany({});
    await handle._getInternalDb().collection('payment_transactions').deleteMany({});
    await handle._getInternalDb().collection('invoices').deleteMany({});
    await handle._getInternalDb().collection('invoice_counters').deleteMany({});
  });

  describe('MongoSubscriptionRepository Isolation', () => {
    it('strictly isolates subscriptions between Tenant A and Tenant B', async () => {
      const subA = await subService.createSubscription(TENANT_A, {
        plan: 'starter',
        interval: 'annual',
        seats: 5,
      });

      // Tenant A can retrieve its subscription
      const fetchedA = await subService.getCurrentSubscription(TENANT_A);
      expect(fetchedA).not.toBeNull();
      expect(fetchedA?.id).toBe(subA.id);

      // Tenant B querying current subscription gets null
      const fetchedB = await subService.getCurrentSubscription(TENANT_B);
      expect(fetchedB).toBeNull();

      // Tenant B querying Tenant A's subscription ID under Tenant B context gets null
      await TenantContext.run(TENANT_B, async () => {
        const directLookup = await subRepo.findById(subA.id);
        expect(directLookup).toBeNull();

        const updateAttempt = await subRepo.updateSeats(subA.id, 10, 15900);
        expect(updateAttempt).toBeNull();
      });

      // Tenant B attempting to update seats on Tenant A's subscription via service throws
      await expect(subService.updateSeats(TENANT_B, subA.id, 10)).rejects.toThrow(
        /Subscription not found/i
      );
    });
  });

  describe('MongoTransactionRepository Isolation', () => {
    it('isolates payment transactions and prevents cross-tenant transaction retrieval', async () => {
      // Record transaction for Tenant A
      await TenantContext.run(TENANT_A, async () => {
        await txRepo.save({
          id: 'tx_01JD_A',
          tenantId: TENANT_A,
          subscriptionId: 'sub_01',
          gatewayPaymentId: 'pay_rzp_A',
          amountPaise: 95400,
          currency: 'INR',
          status: 'success',
          createdAt: new Date(),
        });
      });

      // Tenant A lists its transactions
      const txsA = await txRepo.listByTenant(TENANT_A);
      expect(txsA).toHaveLength(1);
      expect(txsA[0].id).toBe('tx_01JD_A');

      // Tenant B lists transactions and gets an empty list
      const txsB = await txRepo.listByTenant(TENANT_B);
      expect(txsB).toHaveLength(0);

      // Tenant B querying Tenant A's transaction under Tenant B context gets null
      await TenantContext.run(TENANT_B, async () => {
        const directLookup = await txRepo.findById('tx_01JD_A');
        expect(directLookup).toBeNull();
      });
    });
  });

  describe('MongoInvoiceRepository & InvoiceService Isolation', () => {
    it('strictly isolates GST invoices and prevents Tenant B from downloading Tenant A PDF', async () => {
      // Create invoice for Tenant A
      const invoiceA = await invService.createInvoice({
        tenantId: TENANT_A,
        subscriptionId: 'sub_01',
        customerName: 'Alpha Corp Ltd',
        customerGstin: '27AABCU9603R1ZM',
        customerAddress: 'Pune, Maharashtra',
        items: [
          {
            description: 'Starter Plan (Annual)',
            hsnSac: '998313',
            quantity: 5,
            unitPricePaise: 19080,
            amountPaise: 95400,
          },
        ],
      });

      expect(invoiceA).not.toBeNull();
      expect(invoiceA.tenantId).toBe(TENANT_A);

      // Tenant A lists invoices
      const invoicesA = await invService.listInvoices(TENANT_A);
      expect(invoicesA).toHaveLength(1);
      expect(invoicesA[0].id).toBe(invoiceA.id);

      // Tenant B lists invoices and receives zero invoices
      const invoicesB = await invService.listInvoices(TENANT_B);
      expect(invoicesB).toHaveLength(0);

      // Tenant B attempting to read Tenant A's invoice returns null
      const fetchedByB = await invService.getInvoice(TENANT_B, invoiceA.id);
      expect(fetchedByB).toBeNull();

      // Tenant A can generate and download its invoice PDF buffer
      const pdfBufferA = await invService.getInvoicePdf(TENANT_A, invoiceA.id);
      expect(pdfBufferA).toBeInstanceOf(Buffer);
      expect(pdfBufferA.length).toBeGreaterThan(100);

      // Tenant B attempting to download Tenant A's invoice PDF throws error
      await expect(invService.getInvoicePdf(TENANT_B, invoiceA.id)).rejects.toThrow(
        /Invoice .* not found/i
      );
    });
  });
});
