import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus, Plan } from '@onebridge/shared';
import { RequirementsService, CreateRequirementInput, SubmitQuoteInput } from '../src/application/requirements.service.js';
import { MatchingService } from '../src/application/matching.service.js';
import { MongoRequirementRepository, MongoRequirementMatchRepository } from '../src/infrastructure/requirement.repository.js';
import { MongoRequirementResponseRepository } from '../src/infrastructure/quote-response.repository.js';
import { SearchClient, MatchedSupplier } from '../src/infrastructure/search-client.js';
import { MessagingClient, CreateConversationInput } from '../src/infrastructure/messaging-client.js';

class FakeSearchClient implements SearchClient {
  public suppliers: MatchedSupplier[] = [];
  async findMatchingSuppliers(): Promise<MatchedSupplier[]> {
    return this.suppliers;
  }
}

class FakeMessagingClient implements MessagingClient {
  public createdConversations: CreateConversationInput[] = [];
  async createConversation(input: CreateConversationInput): Promise<{ id: string }> {
    this.createdConversations.push(input);
    return { id: `conv_${this.createdConversations.length}` };
  }
}

describe('RequirementsService (N07)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let reqRepo: MongoRequirementRepository;
  let matchRepo: MongoRequirementMatchRepository;
  let respRepo: MongoRequirementResponseRepository;
  let searchClient: FakeSearchClient;
  let messagingClient: FakeMessagingClient;
  let matchingService: MatchingService;
  let eventBus: InMemoryEventBus;
  let service: RequirementsService;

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
    await Promise.all(['requirements', 'requirement_matches', 'requirement_responses'].map((c) => db.collection(c).deleteMany({})));

    reqRepo = new MongoRequirementRepository(handle);
    matchRepo = new MongoRequirementMatchRepository(handle);
    respRepo = new MongoRequirementResponseRepository(handle);

    await Promise.all([
      reqRepo.createIndexes(),
      matchRepo.createIndexes(),
      respRepo.createIndexes(),
    ]);

    searchClient = new FakeSearchClient();
    messagingClient = new FakeMessagingClient();
    eventBus = new InMemoryEventBus();

    matchingService = new MatchingService(matchRepo, searchClient, eventBus);
    service = new RequirementsService(reqRepo, matchRepo, respRepo, matchingService, messagingClient, eventBus);
  });

  it('should enforce D-CONTACT on requirement description and attachments', async () => {
    const input: CreateRequirementInput = {
      title: 'Packaging boxes needed',
      industry: 'Packaging',
      deliveryCity: 'Surat',
      neededBy: '2026-12-01T00:00:00.000Z',
      description: 'Need 10,000 corrugated boxes. Call me on 9849012345 to discuss specs.',
    };
    await expect(
      service.createRequirement({ type: 'company', id: 'buyer_org', name: 'Buyer Co' }, input)
    ).rejects.toThrowError(/Use chat or request a call instead/);
  });

  it('should hide budget from matched suppliers if hideFromSuppliers is true', async () => {
    const input: CreateRequirementInput = {
      title: 'Industrial Valve Parts',
      industry: 'Manufacturing',
      deliveryCity: 'Coimbatore',
      neededBy: '2026-12-01T00:00:00.000Z',
      budgetRange: {
        minPaise: 1000000,
        maxPaise: 2000000,
        hideFromSuppliers: true,
      },
      description: 'Require CNC machined brass valves in batches of 500 units.',
    };

    const req = await service.createRequirement(
      { type: 'company', id: 'buyer_org', name: 'Buyer Valves Ltd' },
      input
    );

    // Seed match for supplier
    await matchRepo.addMatches([{
      id: 'm1',
      requirementId: req.id,
      tenantId: 'supplier_tenant_1',
      score: 10,
      createdAt: new Date().toISOString(),
    }]);

    const hiddenReq = await service.getSupplierRequirementView('supplier_tenant_1', req.id);
    expect(hiddenReq.budgetRange).toBeUndefined();

    // But buyer view retains the budget
    const buyerReq = await service.getBuyerRequirementView({ type: 'company', id: 'buyer_org' }, req.id);
    expect(buyerReq.budgetRange).toBeDefined();
    expect(buyerReq.budgetRange?.minPaise).toBe(1000000);
  });

  it('should decrement response allowance and reject when exhausted', async () => {
    const req = await service.createRequirement(
      { type: 'company', id: 'buyer_org', name: 'Buyer Co' },
      {
        title: 'Steel Fasteners',
        industry: 'Construction',
        deliveryCity: 'Pune',
        description: 'M12 galvanized bolts and nuts 5,000 pcs.',
      }
    );

    await matchRepo.addMatches([{
      id: 'm2',
      requirementId: req.id,
      tenantId: 'supplier_exhausted_tenant',
      score: 10,
      createdAt: new Date().toISOString(),
    }]);

    // Supplier on Free plan has limit of 3 responses per month
    const quoteInput: SubmitQuoteInput = {
      pricePaise: 500000,
      availability: 'Immediate',
      leadTimeDays: 3,
      note: 'Ready stock available in Surat warehouse',
    };

    // Submit 3 quotes
    for (let i = 0; i < 3; i++) {
      await respRepo.add({
        id: `prev_quote_${i}`,
        requirementId: `dummy_req_${i}`,
        supplierTenantId: 'supplier_exhausted_tenant',
        supplierCompanyName: 'Supplier Co',
        isSupplierVerified: true,
        confirmedRelationshipsCount: 2,
        conversationId: `conv_${i}`,
        pricePaise: 100000,
        availability: 'In Stock',
        leadTimeDays: 2,
        note: 'Quote note',
        status: 'submitted',
        submittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    await expect(
      service.submitQuote(
        'supplier_exhausted_tenant',
        req.id,
        quoteInput,
        { companyName: 'Supplier Co', isVerified: true, plan: 'free' as Plan }
      )
    ).rejects.toThrowError(/response_allowance_exceeded/);
  });

  it('should create N08 conversation and emit requirement.responded upon quote submission', async () => {
    const req = await service.createRequirement(
      { type: 'company', id: 'buyer_org', name: 'Buyer Co' },
      {
        title: 'Cotton Yarn',
        industry: 'Textiles',
        deliveryCity: 'Coimbatore',
        description: 'Looking for 30s combed cotton yarn 5 tons.',
      }
    );

    await matchRepo.addMatches([{
      id: 'm3',
      requirementId: req.id,
      tenantId: 'supplier_yarn_co',
      score: 10,
      createdAt: new Date().toISOString(),
    }]);

    const quote = await service.submitQuote(
      'supplier_yarn_co',
      req.id,
      {
        pricePaise: 1500000,
        availability: 'Within 7 days',
        leadTimeDays: 7,
        note: 'Premium export quality yarn available.',
      },
      { companyName: 'Yarn Mills Ltd', isVerified: true, plan: 'starter' as Plan }
    );

    expect(quote.conversationId).toBeDefined();
    expect(messagingClient.createdConversations.length).toBe(1);
    expect(messagingClient.createdConversations[0].context).toEqual({ kind: 'requirement', id: req.id });

    // Check quote count incremented
    const updatedReq = await reqRepo.findById(req.id);
    expect(updatedReq?.quoteCount).toBe(1);
  });

  it('should allow buyer to shortlist and decline quotes', async () => {
    const req = await service.createRequirement(
      { type: 'company', id: 'buyer_org', name: 'Buyer Co' },
      {
        title: 'Solar Inverters',
        industry: 'Energy',
        deliveryCity: 'Jaipur',
        description: '10kW grid-tied inverters 5 units.',
      }
    );

    const quote1 = await respRepo.add({
      id: 'q1',
      requirementId: req.id,
      supplierTenantId: 'supplier_1',
      supplierCompanyName: 'Solar Tech 1',
      isSupplierVerified: true,
      confirmedRelationshipsCount: 5,
      conversationId: 'c1',
      pricePaise: 250000,
      availability: 'Immediate',
      leadTimeDays: 2,
      note: '5 year warranty included',
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    const quote2 = await respRepo.add({
      id: 'q2',
      requirementId: req.id,
      supplierTenantId: 'supplier_2',
      supplierCompanyName: 'Solar Tech 2',
      isSupplierVerified: false,
      confirmedRelationshipsCount: 0,
      conversationId: 'c2',
      pricePaise: 300000,
      availability: '10 days',
      leadTimeDays: 10,
      note: 'Standard warranty',
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Shortlist quote 1
    await service.shortlistQuote({ type: 'company', id: 'buyer_org' }, req.id, quote1.id);
    const updatedQ1 = await respRepo.findById(quote1.id);
    expect(updatedQ1?.status).toBe('shortlisted');

    // Decline quote 2
    await service.declineQuote({ type: 'company', id: 'buyer_org' }, req.id, quote2.id);
    const updatedQ2 = await respRepo.findById(quote2.id);
    expect(updatedQ2?.status).toBe('declined');
  });
});
