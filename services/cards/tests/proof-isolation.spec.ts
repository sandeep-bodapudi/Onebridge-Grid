import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, TenantIsolationError } from '@onebridge/shared';
import { MongoNfcProofRepository } from '../src/infrastructure/mongo-nfc-proof.repository.js';
import { MongoNfcChipRepository } from '../src/infrastructure/mongo-nfc-chip.repository.js';
import type { NfcProofDoc } from '../src/domain/nfc-proof.js';
import type { NfcChipDoc } from '../src/domain/nfc-chip.js';

describe('Cross-Tenant Isolation Tests: NFC Proofs & Chips (AGENTS.md Section 3)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let proofRepo: MongoNfcProofRepository;
  let chipRepo: MongoNfcChipRepository;

  const TENANT_A = '01JACTENANTA00000000000000';
  const TENANT_B = '01JACTENANTB00000000000000';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_cards_isolation');
    proofRepo = new MongoNfcProofRepository(handle);
    chipRepo = new MongoNfcChipRepository(handle);
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('nfc_proofs').deleteMany({});
    await handle._getInternalDb().collection('nfc_chips').deleteMany({});
  });

  it('rejects raw queries without TenantContext with TenantIsolationError', async () => {
    await expect(proofRepo.findOne({ id: 'any-id' } as unknown as Parameters<typeof proofRepo.findOne>[0])).rejects.toThrow(TenantIsolationError);
    await expect(chipRepo.findOne({ uid: '04:AA:BB:CC' } as unknown as Parameters<typeof chipRepo.findOne>[0])).rejects.toThrow(TenantIsolationError);
  });

  it('strictly isolates NFC proof documents between tenants', async () => {
    const proofA: NfcProofDoc = {
      id: 'prf-tenant-a-01',
      tenantId: TENANT_A,
      cardId: 'card-a-1',
      seatId: 'seat-a-1',
      proofHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      frontSvg: '<svg viewBox="0 0 96 60"></svg>',
      backSvg: '<svg viewBox="0 0 96 60"></svg>',
      bleedMm: 3,
      trimWidthMm: 90,
      trimHeightMm: 54,
      approved: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save proof under Tenant A
    await proofRepo.create(proofA);

    // Query under Tenant A must find the document
    const fetchedByA = await proofRepo.findById(TENANT_A, proofA.id);
    expect(fetchedByA).not.toBeNull();
    expect(fetchedByA?.cardId).toBe('card-a-1');

    // Query under Tenant B must return null
    const fetchedByB = await proofRepo.findById(TENANT_B, proofA.id);
    expect(fetchedByB).toBeNull();
  });

  it('strictly isolates NFC chips between tenants', async () => {
    const chipA: NfcChipDoc = {
      uid: '04:12:34:56:78:9A:BC',
      tenantId: TENANT_A,
      cardId: 'card-a-1',
      seatId: 'seat-a-1',
      status: 'active',
      shortLinkCode: 'card-a',
      activatedAt: new Date().toISOString(),
      history: [
        {
          action: 'activated',
          timestamp: new Date().toISOString(),
          performedBy: 'admin-a',
          metadata: { shortLinkCode: 'card-a' },
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Save chip under Tenant A
    await chipRepo.create(chipA);

    // Query under Tenant A must find the chip
    const fetchedByA = await chipRepo.findByUid(TENANT_A, chipA.uid);
    expect(fetchedByA).not.toBeNull();
    expect(fetchedByA?.shortLinkCode).toBe('card-a');

    // Query under Tenant B must return null
    const fetchedByB = await chipRepo.findByUid(TENANT_B, chipA.uid);
    expect(fetchedByB).toBeNull();
  });

  it('prevents cross-tenant chip mutation attempts', async () => {
    const chipA: NfcChipDoc = {
      uid: '04:FF:EE:DD:CC:BB:AA',
      tenantId: TENANT_A,
      cardId: 'card-a-2',
      seatId: 'seat-a-2',
      status: 'active',
      shortLinkCode: 'target-a',
      activatedAt: new Date().toISOString(),
      history: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await chipRepo.create(chipA);

    // Tenant B attempts to hijack Tenant A's chip by disabling it
    const updated = await chipRepo.update(TENANT_B, chipA.uid, {
      status: 'disabled',
    });
    expect(updated).toBeNull();

    // Verify Tenant A's chip remains active
    const verified = await chipRepo.findByUid(TENANT_A, chipA.uid);
    expect(verified?.status).toBe('active');
  });
});
