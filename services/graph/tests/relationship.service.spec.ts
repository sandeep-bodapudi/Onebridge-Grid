import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus, Plan } from '@onebridge/shared';
import { RelationshipService, ProposeRelationshipInput } from '../src/application/relationship.service.js';
import { MongoRelationshipRepository } from '../src/infrastructure/relationship.repository.js';
import { IdentityClient, OrgInfo } from '../src/infrastructure/identity-client.js';

class FakeIdentityClient implements IdentityClient {
  private orgs = new Map<string, OrgInfo>();

  setOrg(info: OrgInfo) {
    this.orgs.set(info.tenantId, info);
    if (info.slug) this.orgs.set(info.slug, info);
  }

  async getOrgInfo(tenantId: string): Promise<OrgInfo | null> {
    return this.orgs.get(tenantId) || null;
  }

  async getOrgBySlug(slug: string): Promise<OrgInfo | null> {
    return this.orgs.get(slug) || null;
  }
}

describe('RelationshipService (N06)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let relRepo: MongoRelationshipRepository;
  let identityClient: FakeIdentityClient;
  let eventBus: InMemoryEventBus;
  let service: RelationshipService;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    const db = handle._getInternalDb();
    await db.collection('relationships').deleteMany({});
    relRepo = new MongoRelationshipRepository(handle);
    await relRepo.createIndexes();
    identityClient = new FakeIdentityClient();
    eventBus = new InMemoryEventBus();
    service = new RelationshipService(relRepo, identityClient, eventBus);

    // Seed mock orgs
    identityClient.setOrg({
      tenantId: 'tenant_a',
      companyName: 'Company A Ltd',
      slug: 'company-a-slug',
      ownerPersonId: 'person_owner_a',
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_b',
      companyName: 'Company B Ltd',
      slug: 'company-b-slug',
      ownerPersonId: 'person_owner_b',
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_same_owner',
      companyName: 'Related Company Ltd',
      slug: 'related-company-slug',
      ownerPersonId: 'person_owner_a', // Shares owner with tenant_a
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_unverified',
      companyName: 'Unverified Supplies Co',
      slug: 'unverified-slug',
      ownerPersonId: 'person_owner_c',
      isKybVerified: false,
    });
  });

  it('should prevent confirmation between two companies sharing the same owner (anti-gaming)', async () => {
    // Propose relationship between tenant_a and tenant_same_owner
    const input: ProposeRelationshipInput = {
      toTenantId: 'tenant_same_owner',
      type: 'supplier_of',
    };
    const rel = await service.proposeRelationship(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      input
    );

    await expect(
      service.confirmRelationship(
        { id: 'person_owner_a', role: 'owner' },
        'tenant_same_owner',
        rel.id
      )
    ).rejects.toThrowError(/same_owner_relationship_prohibited/);
  });

  it('should auto-compute reverse relationship type on display', async () => {
    // A proposes 'supplier_of' B and B confirms
    const input: ProposeRelationshipInput = {
      toTenantId: 'tenant_b',
      type: 'supplier_of',
      sinceYear: 2022,
      productsOrServices: 'Industrial packaging boxes',
    };
    const rel = await service.proposeRelationship(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      input
    );

    await service.confirmRelationship(
      { id: 'person_owner_b', role: 'owner' },
      'tenant_b',
      rel.id
    );

    // A supplies B -> For A, B is a client; For B, A is a supplier
    const aView = await service.listConfirmed('company-a-slug');
    const bView = await service.listConfirmed('company-b-slug');

    expect(aView.clients.length).toBe(1);
    expect(aView.clients[0].toTenantId === 'tenant_b' || aView.clients[0].fromTenantId === 'tenant_b').toBe(true);

    expect(bView.suppliers.length).toBe(1);
    expect(bView.suppliers[0].fromTenantId === 'tenant_a' || bView.suppliers[0].toTenantId === 'tenant_a').toBe(true);
  });

  it('should mark badge as Verified relationship if both KYB verified, else Confirmed relationship', async () => {
    // Both KYB verified (A and B)
    const rel1 = await service.proposeRelationship(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      { toTenantId: 'tenant_b', type: 'partner' }
    );
    await service.confirmRelationship(
      { id: 'person_owner_b', role: 'owner' },
      'tenant_b',
      rel1.id
    );

    const verifiedBadge = await service.getRelationshipBadge(rel1.id);
    expect(verifiedBadge.badge).toBe('Verified relationship');

    // One unverified (A and unverified)
    const rel2 = await service.proposeRelationship(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      { toTenantId: 'tenant_unverified', type: 'client_of' }
    );
    await service.confirmRelationship(
      { id: 'person_owner_c', role: 'owner' },
      'tenant_unverified',
      rel2.id
    );

    const unverifiedBadge = await service.getRelationshipBadge(rel2.id);
    expect(unverifiedBadge.badge).toBe('Confirmed relationship');
  });

  it('should count private relationships without revealing partner identity', async () => {
    // A proposes 3 private supplier relationships with B, C, D
    identityClient.setOrg({
      tenantId: 'tenant_secret_1',
      companyName: 'Secret Client 1',
      slug: 'secret-1',
      ownerPersonId: 'p_sec_1',
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_secret_2',
      companyName: 'Secret Client 2',
      slug: 'secret-2',
      ownerPersonId: 'p_sec_2',
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_secret_3',
      companyName: 'Secret Client 3',
      slug: 'secret-3',
      ownerPersonId: 'p_sec_3',
      isKybVerified: true,
    });

    for (const secretTenant of ['tenant_secret_1', 'tenant_secret_2', 'tenant_secret_3']) {
      const rel = await service.proposeRelationship(
        { id: 'person_owner_a', role: 'owner' },
        'tenant_a',
        { toTenantId: secretTenant, type: 'supplier_of' }
      );
      await service.confirmRelationship(
        { id: 'p_owner', role: 'owner' },
        secretTenant,
        rel.id
      );
      // Mark as private on tenant_a side
      await service.updateRelationship(
        { id: 'person_owner_a', role: 'owner' },
        'tenant_a',
        rel.id,
        { visibility: 'private' }
      );
    }

    const summary = await service.listConfirmed('company-a-slug');
    expect(summary.privateClientsCount).toBe(3);
    expect(summary.clients.some((c) => c.toCompanyName?.includes('Secret Client'))).toBe(false);
  });

  it('should block Free plan companies from proposing relationships', async () => {
    await expect(
      service.proposeRelationship(
        { id: 'person_free', role: 'owner' },
        'tenant_a',
        { toTenantId: 'tenant_b', type: 'partner' },
        'free' as Plan
      )
    ).rejects.toThrowError(/Cannot propose relationships on Free plan/);
  });

  it('should block non-target company from confirming relationship (cross-tenant security)', async () => {
    const rel = await service.proposeRelationship(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      { toTenantId: 'tenant_b', type: 'partner' }
    );

    // Tenant unverified attempts to confirm
    await expect(
      service.confirmRelationship(
        { id: 'person_owner_c', role: 'owner' },
        'tenant_unverified',
        rel.id
      )
    ).rejects.toThrowError(/Only the receiving company can confirm/);
  });
});
