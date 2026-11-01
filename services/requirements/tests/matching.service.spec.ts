import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus } from '@onebridge/shared';
import { MatchingService } from '../src/application/matching.service.js';
import { MongoRequirementMatchRepository } from '../src/infrastructure/requirement.repository.js';
import { SearchClient, MatchedSupplier } from '../src/infrastructure/search-client.js';
import { RequirementProps } from '../src/domain/requirement.js';

class FakeSearchClient implements SearchClient {
  public suppliers: MatchedSupplier[] = [];
  async findMatchingSuppliers(): Promise<MatchedSupplier[]> {
    return this.suppliers;
  }
}

describe('MatchingService (N07 Matching Engine)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let matchRepo: MongoRequirementMatchRepository;
  let searchClient: FakeSearchClient;
  let eventBus: InMemoryEventBus;
  let service: MatchingService;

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
    await db.collection('requirement_matches').deleteMany({});
    matchRepo = new MongoRequirementMatchRepository(handle);
    await matchRepo.createIndexes();
    searchClient = new FakeSearchClient();
    eventBus = new InMemoryEventBus();
    service = new MatchingService(matchRepo, searchClient, eventBus);
  });

  it('should rank verified suppliers first and exclude self-match', async () => {
    searchClient.suppliers = [
      { tenantId: 'supplier_unverified_high_score', isVerified: false, score: 95 },
      { tenantId: 'supplier_buyer_self', isVerified: true, score: 100 },
      { tenantId: 'supplier_verified_standard', isVerified: true, score: 80 },
    ];

    const sampleReq: RequirementProps = {
      id: 'req_match_1',
      buyerType: 'company',
      buyerId: 'supplier_buyer_self',
      tenantId: 'supplier_buyer_self',
      buyerName: 'Self Buyer Co',
      deliveryCity: 'Pune',
      isBuyerVerified: true,
      buyerAnonymous: false,
      title: 'CNC Precision Parts',
      industry: 'Manufacturing',
      description: 'Require batch of 500 parts',
      visibility: 'matched_only',
      status: 'open',
      quoteCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    };

    const matchedTenantIds = await service.matchRequirement(sampleReq);

    // Excludes self-matching
    expect(matchedTenantIds.includes('supplier_buyer_self')).toBe(false);

    // Verified supplier appears first even if unverified has higher raw score
    expect(matchedTenantIds[0]).toBe('supplier_verified_standard');
    expect(matchedTenantIds[1]).toBe('supplier_unverified_high_score');
  });
});
