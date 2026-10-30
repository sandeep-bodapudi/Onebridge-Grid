import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, TenantIsolationError } from '@onebridge/shared';
import { MongoNfcOrderRepository } from '../src/infrastructure/mongo-nfc-order.repository.js';
import type { NfcOrderDoc } from '../src/domain/nfc-order.js';

describe('Cross-Tenant Isolation Tests: NFC Orders (AGENTS.md Section 3)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let orderRepo: MongoNfcOrderRepository;

  const TENANT_A = '01JACTENANTA00000000000000';
  const TENANT_B = '01JACTENANTB00000000000000';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_payments_nfc_isolation');
    orderRepo = new MongoNfcOrderRepository(handle);
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('nfc_orders').deleteMany({});
  });

  it('rejects raw queries executed without TenantContext with TenantIsolationError', async () => {
    await expect(
      orderRepo.findOne({ id: 'any-order' } as unknown as Parameters<typeof orderRepo.findOne>[0])
    ).rejects.toThrow(TenantIsolationError);
  });

  it('strictly isolates NFC orders between tenants', async () => {
    const orderA: NfcOrderDoc = {
      id: 'ord-isolation-001',
      orderNumber: 'OB-NFC-2026-00001',
      tenantId: TENANT_A,
      items: [
        {
          cardId: 'card-a-1',
          seatId: 'seat-a-1',
          material: 'pvc',
          family: 'small_business',
          proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        },
      ],
      status: 'proof_approved',
      subtotalPaise: 59900,
      discountPaise: 0,
      discountPercentage: 0,
      taxPaise: 10782,
      totalPaise: 70682,
      shippingAddress: {
        recipientName: 'Amit Patel',
        phone: '+91 98111 22233',
        line1: '12 Corporate Avenue',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save order under Tenant A
    await orderRepo.create(orderA);

    // Tenant A can retrieve the order
    const fetchedByA = await orderRepo.findById(TENANT_A, orderA.id);
    expect(fetchedByA).not.toBeNull();
    expect(fetchedByA?.orderNumber).toBe('OB-NFC-2026-00001');

    // Tenant B querying for the same order returns null
    const fetchedByB = await orderRepo.findById(TENANT_B, orderA.id);
    expect(fetchedByB).toBeNull();

    // Tenant B listing orders gets empty array
    const listB = await orderRepo.listByTenant(TENANT_B);
    expect(listB).toHaveLength(0);

    // Tenant A listing orders gets the order
    const listA = await orderRepo.listByTenant(TENANT_A);
    expect(listA).toHaveLength(1);
    expect(listA[0].id).toBe(orderA.id);
  });

  it('prevents cross-tenant update attempts', async () => {
    const orderA: NfcOrderDoc = {
      id: 'ord-isolation-002',
      orderNumber: 'OB-NFC-2026-00002',
      tenantId: TENANT_A,
      items: [
        {
          cardId: 'card-a-2',
          seatId: 'seat-a-2',
          material: 'wood',
          family: 'owner_leadership',
          proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        },
      ],
      status: 'placed',
      subtotalPaise: 99900,
      discountPaise: 0,
      discountPercentage: 0,
      taxPaise: 17982,
      totalPaise: 117882,
      shippingAddress: {
        recipientName: 'Priya Verma',
        phone: '+91 98222 33344',
        line1: '45 Residency Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560025',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await orderRepo.create(orderA);

    // Tenant B attempts to update Tenant A's order to 'delivered'
    const result = await orderRepo.update(TENANT_B, orderA.id, {
      status: 'delivered',
    });
    // Update should return null or affect 0 documents because tenantId does not match
    expect(result).toBeNull();

    // Verify Tenant A's order remains at 'placed'
    const verified = await orderRepo.findById(TENANT_A, orderA.id);
    expect(verified?.status).toBe('placed');
  });
});
