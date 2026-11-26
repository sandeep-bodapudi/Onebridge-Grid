import './setup-mongo.js';
import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  connectMongo,
  MongoConnectionHandle,
  TenantScopedRepository,
  GlobalRepository,
  TenantContext,
  TenantIsolationError,
  type Filter,
  type UpdateFilter,
} from '../packages/shared/src/index.js';

interface AuditDocument {
  id?: string;
  tenantId?: string;
  name?: string;
  title?: string;
  seatNumber?: string;
  orderNumber?: string;
  encryptedData?: string;
  active?: boolean;
  [key: string]: unknown;
}

describe('Milestone 9 - Track 2: Cross-Tenant Isolation Security Audit', () => {
  let mongod: MongoMemoryServer | null = null;
  let handle: MongoConnectionHandle;

  const TENANT_ALPHA = '01ALPHA0000000000000000001';
  const TENANT_BETA = '01BETA00000000000000000002';

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI;
    if (uri) {
      handle = await connectMongo(uri);
    } else {
      try {
        handle = await connectMongo('mongodb://127.0.0.1:27017/onebridge_audit_test');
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

  describe('1. Read Isolation & Query Scoping Across Tenant-Scoped Collections', () => {
    it('strictly confines find, findOne, and countDocuments to the active tenant', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      // Seed Card for Tenant Alpha
      await TenantContext.run(TENANT_ALPHA, async () => {
        await cardsRepo.insertOne({
          id: 'card-alpha-1',
          name: 'Alpha Executive',
          title: 'CEO',
        });
      });

      // Seed Card for Tenant Beta
      await TenantContext.run(TENANT_BETA, async () => {
        await cardsRepo.insertOne({
          id: 'card-beta-1',
          name: 'Beta Director',
          title: 'CTO',
        });
      });

      // Alpha queries
      await TenantContext.run(TENANT_ALPHA, async () => {
        const alphaCards = await cardsRepo.find({});
        expect(alphaCards).toHaveLength(1);
        expect(alphaCards[0].id).toBe('card-alpha-1');
        expect(alphaCards[0].tenantId).toBe(TENANT_ALPHA);

        // Alpha attempts to query Beta's card by ID
        const betaCardLookedUpByAlpha = await cardsRepo.findOne({ id: 'card-beta-1' });
        expect(betaCardLookedUpByAlpha).toBeNull();

        const count = await cardsRepo.countDocuments({});
        expect(count).toBe(1);
      });

      // Beta queries
      await TenantContext.run(TENANT_BETA, async () => {
        const betaCards = await cardsRepo.find({});
        expect(betaCards).toHaveLength(1);
        expect(betaCards[0].id).toBe('card-beta-1');
        expect(betaCards[0].tenantId).toBe(TENANT_BETA);

        const count = await cardsRepo.countDocuments({});
        expect(count).toBe(1);
      });
    });

    it('enforces isolation on leads, seats, and nfc_orders collections', async () => {
      const leadsRepo = new TenantScopedRepository<AuditDocument>(handle, 'leads');
      const seatsRepo = new TenantScopedRepository<AuditDocument>(handle, 'seats');
      const ordersRepo = new TenantScopedRepository<AuditDocument>(handle, 'nfc_orders');

      // Seed for Alpha
      await TenantContext.run(TENANT_ALPHA, async () => {
        await leadsRepo.insertOne({ id: 'lead-a1', encryptedData: 'enc-alpha' });
        await seatsRepo.insertOne({ id: 'seat-a1', seatNumber: 'SEAT-01' });
        await ordersRepo.insertOne({ id: 'ord-a1', orderNumber: 'OB-NFC-001' });
      });

      // Seed for Beta
      await TenantContext.run(TENANT_BETA, async () => {
        await leadsRepo.insertOne({ id: 'lead-b1', encryptedData: 'enc-beta' });
        await seatsRepo.insertOne({ id: 'seat-b1', seatNumber: 'SEAT-02' });
        await ordersRepo.insertOne({ id: 'ord-b1', orderNumber: 'OB-NFC-002' });
      });

      // Verify Alpha context cannot see Beta records across any collection
      await TenantContext.run(TENANT_ALPHA, async () => {
        const leads = await leadsRepo.find({});
        expect(leads.map((l) => l.id)).toEqual(['lead-a1']);

        const seats = await seatsRepo.find({});
        expect(seats.map((s) => s.id)).toEqual(['seat-a1']);

        const orders = await ordersRepo.find({});
        expect(orders.map((o) => o.id)).toEqual(['ord-a1']);

        expect(await leadsRepo.findOne({ id: 'lead-b1' })).toBeNull();
        expect(await seatsRepo.findOne({ id: 'seat-b1' })).toBeNull();
        expect(await ordersRepo.findOne({ id: 'ord-b1' })).toBeNull();
      });
    });
  });

  describe('2. Filter Spoofing Prevention', () => {
    it('throws TenantIsolationError if query filter explicitly specifies a mismatched tenantId', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      await TenantContext.run(TENANT_ALPHA, async () => {
        // Direct spoof attempt in filter
        await expect(
          cardsRepo.find({ tenantId: TENANT_BETA })
        ).rejects.toThrow(TenantIsolationError);

        // Nested in $or
        await expect(
          cardsRepo.find({
            $or: [{ name: 'Test' }, { tenantId: TENANT_BETA }],
          } as Filter<AuditDocument>)
        ).rejects.toThrow(TenantIsolationError);

        // Nested in $and
        await expect(
          cardsRepo.find({
            $and: [{ active: true }, { tenantId: TENANT_BETA }],
          } as Filter<AuditDocument>)
        ).rejects.toThrow(TenantIsolationError);
      });
    });
  });

  describe('3. Write, Update & Tamper Protection', () => {
    it('refuses cross-tenant updates and rejects tenantId mutation in $set or $unset', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      await TenantContext.run(TENANT_ALPHA, async () => {
        // Alpha attempts to update Beta's card
        const updateResult = await cardsRepo.updateOne(
          { id: 'card-beta-1' },
          { $set: { name: 'Compromised Name' } }
        );
        expect(updateResult.matchedCount).toBe(0);
        expect(updateResult.modifiedCount).toBe(0);

        // Attempt to mutate tenantId in $set
        await expect(
          cardsRepo.updateOne(
            { id: 'card-alpha-1' },
            { $set: { tenantId: '01EVIL00000000000000000000' } } as UpdateFilter<AuditDocument>
          )
        ).rejects.toThrow(TenantIsolationError);

        // Attempt to unset tenantId
        await expect(
          cardsRepo.updateOne(
            { id: 'card-alpha-1' },
            { $unset: { tenantId: '' } } as UpdateFilter<AuditDocument>
          )
        ).rejects.toThrow(TenantIsolationError);
      });

      // Verify Beta's card was NOT touched
      await TenantContext.run(TENANT_BETA, async () => {
        const betaCard = await cardsRepo.findOne({ id: 'card-beta-1' });
        expect(betaCard?.name).toBe('Beta Director');
      });
    });

    it('refuses insertOne or insertMany with a mismatched tenantId', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      await TenantContext.run(TENANT_ALPHA, async () => {
        await expect(
          cardsRepo.insertOne({
            id: 'card-forged',
            tenantId: TENANT_BETA,
            name: 'Forged Card',
          })
        ).rejects.toThrow(TenantIsolationError);
      });
    });
  });

  describe('4. Cross-Tenant Delete Protection', () => {
    it('refuses cross-tenant deleteOne and scopes deleteMany exclusively to active tenant', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      await TenantContext.run(TENANT_ALPHA, async () => {
        // Attempting to delete Beta's card while in Alpha context
        const deleteResult = await cardsRepo.deleteOne({ id: 'card-beta-1' });
        expect(deleteResult.deletedCount).toBe(0);

        // deleteMany({}) under Alpha context deletes Alpha's records only
        const deleteManyResult = await cardsRepo.deleteMany({});
        expect(deleteManyResult.deletedCount).toBe(1);
      });

      // Verify Beta's card is still safe and intact in the database
      await TenantContext.run(TENANT_BETA, async () => {
        const betaCard = await cardsRepo.findOne({ id: 'card-beta-1' });
        expect(betaCard).not.toBeNull();
        expect(betaCard?.id).toBe('card-beta-1');
      });
    });
  });

  describe('5. Missing Context Guard', () => {
    it('throws TenantIsolationError when calling repository methods without TenantContext.run', async () => {
      const cardsRepo = new TenantScopedRepository<AuditDocument>(handle, 'cards');

      // Direct call outside TenantContext.run
      await expect(cardsRepo.find({})).rejects.toThrow(TenantIsolationError);
      await expect(cardsRepo.findOne({ id: 'any' })).rejects.toThrow(TenantIsolationError);
      await expect(cardsRepo.countDocuments({})).rejects.toThrow(TenantIsolationError);
      await expect(cardsRepo.insertOne({ name: 'Orphan' })).rejects.toThrow(TenantIsolationError);
      await expect(
        cardsRepo.updateOne({ id: 'any' }, { $set: { name: 'Update' } })
      ).rejects.toThrow(TenantIsolationError);
      await expect(cardsRepo.deleteOne({ id: 'any' })).rejects.toThrow(TenantIsolationError);
    });
  });

  describe('6. Collection Classification Architecture Invariants', () => {
    it('refuses TenantScopedRepository instantiation on allowlisted global collections', () => {
      expect(() => new TenantScopedRepository(handle, 'persons')).toThrow(
        /Collection "persons" is classified as "global", not "tenant-scoped"/
      );
      expect(() => new TenantScopedRepository(handle, 'sessions')).toThrow(
        /Collection "sessions" is classified as "global", not "tenant-scoped"/
      );
      expect(() => new TenantScopedRepository(handle, 'students')).toThrow(
        /Collection "students" is classified as "global", not "tenant-scoped"/
      );
      expect(() => new TenantScopedRepository(handle, 'rate_limits')).toThrow(
        /Collection "rate_limits" is classified as "global", not "tenant-scoped"/
      );
    });

    it('refuses GlobalRepository instantiation on tenant-scoped collections', () => {
      expect(() => new GlobalRepository(handle, 'cards')).toThrow(
        /Collection "cards" is classified as "tenant-scoped". GlobalRepository can only be used for allowlisted global collections/
      );
      expect(() => new GlobalRepository(handle, 'seats')).toThrow(
        /Collection "seats" is classified as "tenant-scoped"/
      );
      expect(() => new GlobalRepository(handle, 'leads')).toThrow(
        /Collection "leads" is classified as "tenant-scoped"/
      );
      expect(() => new GlobalRepository(handle, 'nfc_orders')).toThrow(
        /Collection "nfc_orders" is classified as "tenant-scoped"/
      );
    });
  });
});
