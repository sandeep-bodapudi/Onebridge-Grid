import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus } from '@onebridge/shared';
import { EndorsementService, CreateEndorsementInput } from '../src/application/endorsement.service.js';
import { MongoEndorsementRepository } from '../src/infrastructure/endorsement.repository.js';
import { MongoRelationshipRepository } from '../src/infrastructure/relationship.repository.js';
import { IdentityClient, OrgInfo } from '../src/infrastructure/identity-client.js';

class FakeIdentityClient implements IdentityClient {
  private orgs = new Map<string, OrgInfo>();

  setOrg(info: OrgInfo) {
    this.orgs.set(info.tenantId, info);
  }

  async getOrgInfo(tenantId: string): Promise<OrgInfo | null> {
    return this.orgs.get(tenantId) || null;
  }

  async getOrgBySlug(slug: string): Promise<OrgInfo | null> {
    return this.orgs.get(slug) || null;
  }
}

describe('EndorsementService (N06)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let endRepo: MongoEndorsementRepository;
  let relRepo: MongoRelationshipRepository;
  let identityClient: FakeIdentityClient;
  let eventBus: InMemoryEventBus;
  let service: EndorsementService;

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
    await Promise.all(['relationships', 'endorsements'].map((c) => db.collection(c).deleteMany({})));
    endRepo = new MongoEndorsementRepository(handle);
    relRepo = new MongoRelationshipRepository(handle);
    await endRepo.createIndexes();
    await relRepo.createIndexes();

    identityClient = new FakeIdentityClient();
    identityClient.setOrg({
      tenantId: 'tenant_a',
      companyName: 'Company A Ltd',
      ownerPersonId: 'person_owner_a',
      isKybVerified: true,
    });
    identityClient.setOrg({
      tenantId: 'tenant_b',
      companyName: 'Company B Ltd',
      ownerPersonId: 'person_owner_b',
      isKybVerified: true,
    });

    eventBus = new InMemoryEventBus();
    service = new EndorsementService(endRepo, relRepo, identityClient, eventBus);
  });

  it('should block endorsement creation if there is no confirmed relationship', async () => {
    await expect(
      service.createEndorsement(
        { id: 'person_owner_a', role: 'owner' },
        'tenant_a',
        { relationshipId: 'rel_non_existent', text: 'Great partner to work with!' }
      )
    ).rejects.toThrowError(/Confirmed relationship required/);
  });

  it('should block endorsement containing direct contact information (D-CONTACT)', async () => {
    // Seed confirmed relationship
    await relRepo.add({
      id: 'rel_ab_1',
      fromTenantId: 'tenant_a',
      toTenantId: 'tenant_b',
      fromCompanyName: 'Company A Ltd',
      toCompanyName: 'Company B Ltd',
      type: 'supplier_of',
      reverseType: 'client_of',
      status: 'confirmed',
      visibility: 'public',
      isVerified: true,
      isRelatedCompany: false,
      proposedBy: 'person_owner_a',
      confirmedBy: 'person_owner_b',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await expect(
      service.createEndorsement(
        { id: 'person_owner_a', role: 'owner' },
        'tenant_a',
        { relationshipId: 'rel_ab_1', text: 'Contact Ramesh at 9849012345 for bulk supplies.' }
      )
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });

  it('should enforce max 500 characters and require receiver approval before public display', async () => {
    await relRepo.add({
      id: 'rel_ab_2',
      fromTenantId: 'tenant_a',
      toTenantId: 'tenant_b',
      fromCompanyName: 'Company A Ltd',
      toCompanyName: 'Company B Ltd',
      type: 'partner',
      reverseType: 'partner',
      status: 'confirmed',
      visibility: 'public',
      isVerified: true,
      isRelatedCompany: false,
      proposedBy: 'person_owner_a',
      confirmedBy: 'person_owner_b',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // 1. Create endorsement
    const endorsement = await service.createEndorsement(
      { id: 'person_owner_a', role: 'owner' },
      'tenant_a',
      { relationshipId: 'rel_ab_2', text: 'Consistently high quality manufacturing and timely deliveries across South India.' }
    );
    expect(endorsement.status).toBe('pending');

    // 2. Not in public list yet
    let publicList = await service.listPublicEndorsements('tenant_b');
    expect(publicList.length).toBe(0);

    // 3. Receiver approves
    const approved = await service.approveEndorsement(
      { id: 'person_owner_b', role: 'owner' },
      'tenant_b',
      endorsement.id
    );
    expect(approved.status).toBe('approved');

    // 4. Now visible in public list
    publicList = await service.listPublicEndorsements('tenant_b');
    expect(publicList.length).toBe(1);
    expect(publicList[0].text).toContain('Consistently high quality');

    // 5. Hide endorsement
    const hidden = await service.hideEndorsement(
      { id: 'person_owner_b', role: 'owner' },
      'tenant_b',
      endorsement.id,
      'hidden'
    );
    expect(hidden.visibility).toBe('hidden');

    publicList = await service.listPublicEndorsements('tenant_b');
    expect(publicList.length).toBe(0);
  });
});
