import './setup-mongo.js';
import { describe, it, beforeAll, afterAll, beforeEach, expect } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  connectMongo,
  MongoConnectionHandle,
  type Db,
  type Filter,
} from '../packages/shared/src/index.js';
import {
  reindexSearch,
  industriesFor,
  citySlug,
} from '../scripts/reindex-search.mjs';
import {
  MongoSearchIndex,
  type SearchDoc,
} from '../services/search/src/index.js';

describe('Milestone 9 - Track 4: Search Reindexing Routine & Index Maintenance (N03 / F26)', () => {
  let mongod: MongoMemoryServer | null = null;
  let handle: MongoConnectionHandle;
  let db: Db;
  let searchIndex: MongoSearchIndex;

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI;
    if (uri) {
      handle = await connectMongo(uri);
    } else {
      try {
        handle = await connectMongo('mongodb://127.0.0.1:27017/onebridge_reindex_test');
      } catch {
        mongod = await MongoMemoryServer.create();
        handle = await connectMongo(mongod.getUri());
      }
    }
    db = handle._getInternalDb();
    searchIndex = new MongoSearchIndex(handle);
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await db.collection('search_documents').deleteMany({});
    await db.collection('organizations').deleteMany({});
    await db.collection('company_profiles').deleteMany({});
    await db.collection('member_profiles').deleteMany({});
  });

  it('correctly derives taxonomy and city slugs', () => {
    expect(industriesFor('Manufacturing')).toEqual(['manufacturing']);
    expect(industriesFor('CNC machining & fabrication')).toEqual(['manufacturing']);
    expect(industriesFor('IT services & consulting')).toEqual(['business-services']);
    expect(industriesFor(undefined)).toEqual([]);

    expect(citySlug(' Hyderabad ')).toBe('hyderabad');
    expect(citySlug('Bengaluru, Karnataka')).toBe('bengaluru-karnataka');
    expect(citySlug(undefined)).toBeUndefined();
  });

  it('reindexes active and lapsed companies with profiles, catalogues, and tags', async () => {
    // 1. Seed active company with profile and catalogue
    await db.collection('organizations').insertOne({
      id: 'org_aero_1',
      name: 'Deccan Aero Tech',
      slug: 'deccan-aero-tech',
      industry: 'Manufacturing',
      city: 'Hyderabad',
      plan: 'business',
      verifiedBadge: true,
      size: '51-200',
      about: 'Precision aerospace engineering and CNC components.',
      logo: 'https://cdn.onebridge.in/logos/deccan.png',
      updatedAt: '2026-10-01T10:00:00.000Z',
    });

    await db.collection('company_profiles').insertOne({
      id: 'org_aero_1',
      tenantId: 'org_aero_1',
      status: 'active',
      seoIndexable: true,
      products: [
        { name: 'Titanium turbine blades', category: 'Turbines' },
        { name: 'Inconel fasteners', category: 'Fasteners' },
      ],
      services: [{ name: '5-axis CNC machining' }],
      portfolio: [{ title: 'ISRO subassembly 2026' }],
      about: 'Precision aerospace engineering and CNC components.',
    });

    // 2. Seed lapsed company
    await db.collection('organizations').insertOne({
      id: 'org_lapsed_2',
      name: 'Golconda Logistics',
      slug: 'golconda-logistics',
      industry: 'Logistics and transport',
      city: 'Secunderabad',
      plan: 'starter',
      status: 'lapsed',
      size: '11-50',
      about: 'Freight logistics.',
      updatedAt: '2026-09-01T10:00:00.000Z',
    });

    await db.collection('company_profiles').insertOne({
      id: 'org_lapsed_2',
      tenantId: 'org_lapsed_2',
      status: 'lapsed',
      seoIndexable: false,
      products: [{ name: 'Lapsed freight service' }],
      portfolio: [{ title: 'Old warehouse project' }],
    });

    // 3. Seed standalone organization without company_profiles document
    await db.collection('organizations').insertOne({
      id: 'org_solo_3',
      name: 'Telangana Steel Mart',
      slug: 'telangana-steel-mart',
      industry: 'Steel trading',
      city: 'Hyderabad',
      plan: 'starter',
      kybStatus: 'verified',
      size: '1-10',
      about: 'Wholesale TMT bars and structural steel.',
      updatedAt: '2026-10-15T10:00:00.000Z',
    });

    // Execute reindexer routine
    const summary = await reindexSearch(db, { logger: () => {} });
    expect(summary.companies).toBe(3);
    expect(summary.members).toBe(0);
    expect(summary.total).toBe(3);

    // Verify Deccan Aero Tech
    const aeroDoc = await db.collection<SearchDoc>('search_documents').findOne({ id: 'company:org_aero_1' } as Filter<SearchDoc>);
    expect(aeroDoc).not.toBeNull();
    expect(aeroDoc?.kind).toBe('company');
    expect(aeroDoc?.name).toBe('Deccan Aero Tech');
    expect(aeroDoc?.handle).toBe('deccan-aero-tech');
    expect(aeroDoc?.headline).toBe('Manufacturing · Hyderabad');
    expect(aeroDoc?.verified).toBe(true);
    expect(aeroDoc?.plan).toBe('business');
    expect(aeroDoc?.hasCatalogue).toBe(true);
    expect(aeroDoc?.indexable).toBe(true);
    expect(aeroDoc?.tags).toContain('Titanium turbine blades');
    expect(aeroDoc?.tags).toContain('Turbines');
    expect(aeroDoc?.tags).toContain('5-axis CNC machining');
    expect(aeroDoc?.body).toContain('ISRO subassembly 2026');
    expect(aeroDoc?.completeness).toBe(1.0); // about, logo, products, city all filled

    // Verify Golconda Logistics (lapsed)
    const lapsedDoc = await db.collection<SearchDoc>('search_documents').findOne({ id: 'company:org_lapsed_2' } as Filter<SearchDoc>);
    expect(lapsedDoc).not.toBeNull();
    expect(lapsedDoc?.hasCatalogue).toBe(false);
    expect(lapsedDoc?.indexable).toBe(false);
    expect(lapsedDoc?.tags).toHaveLength(0); // Lapsed products are scrubbed from search tags

    // Verify standalone company
    const soloDoc = await db.collection<SearchDoc>('search_documents').findOne({ id: 'company:org_solo_3' } as Filter<SearchDoc>);
    expect(soloDoc).not.toBeNull();
    expect(soloDoc?.verified).toBe(true); // kybStatus: 'verified'
    expect(soloDoc?.industries).toContain('trading');
  });

  it('reindexes member profiles with skills, bio, visibility and completeness', async () => {
    await db.collection('member_profiles').insertOne({
      personId: 'usr_priya_101',
      name: 'Priya Sharma',
      handle: 'priya-sharma',
      headline: 'Principal Aerodynamics Engineer',
      city: 'Hyderabad',
      about: 'Specialising in hypersonic boundary layers and computational fluid dynamics.',
      skills: ['CFD Analysis', 'OpenFOAM', 'Aerodynamics', 'Hypersonics'],
      photoUrl: 'https://cdn.onebridge.in/avatars/priya.jpg',
      visibility: 'everyone',
      updatedAt: '2026-10-20T12:00:00.000Z',
    });

    await db.collection('member_profiles').insertOne({
      personId: 'usr_arjun_102',
      name: 'Arjun Mehta',
      handle: 'arjun-mehta',
      headline: 'Senior Defense Consultant',
      city: 'New Delhi',
      about: 'Procurement policy and defense systems.',
      skills: ['Defense Systems'],
      visibility: 'members', // Restricted visibility
      updatedAt: '2026-10-22T12:00:00.000Z',
    });

    const summary = await reindexSearch(db, { logger: () => {} });
    expect(summary.members).toBe(2);
    expect(summary.companies).toBe(0);

    const priyaDoc = await db.collection<SearchDoc>('search_documents').findOne({ id: 'member:usr_priya_101' } as Filter<SearchDoc>);
    expect(priyaDoc).not.toBeNull();
    expect(priyaDoc?.kind).toBe('member');
    expect(priyaDoc?.name).toBe('Priya Sharma');
    expect(priyaDoc?.handle).toBe('priya-sharma');
    expect(priyaDoc?.citySlug).toBe('hyderabad');
    expect(priyaDoc?.tags).toEqual(['CFD Analysis', 'OpenFOAM', 'Aerodynamics', 'Hypersonics']);
    expect(priyaDoc?.completeness).toBe(1.0); // 5/5 filled
    expect(priyaDoc?.visibility).toBe('everyone');
    expect(priyaDoc?.indexable).toBe(false);

    const arjunDoc = await db.collection<SearchDoc>('search_documents').findOne({ id: 'member:usr_arjun_102' } as Filter<SearchDoc>);
    expect(arjunDoc).not.toBeNull();
    expect(arjunDoc?.visibility).toBe('members');
  });

  it('creates unique and compound index specifications on search_documents', async () => {
    await reindexSearch(db, { logger: () => {} });

    const indexes = await db.collection('search_documents').indexes();
    const indexNames = indexes.map((idx) => idx.name);

    expect(indexNames).toContain('id_1');
    expect(indexNames).toContain('kind_1_citySlug_1_industries_1');
    expect(indexNames).toContain('name_1');

    const idIndex = indexes.find((idx) => idx.name === 'id_1');
    expect(idIndex?.unique).toBe(true);
  });

  it('is completely idempotent when executed multiple times', async () => {
    await db.collection('organizations').insertOne({
      id: 'org_repeat_1',
      name: 'Kavita Heavy Industries',
      slug: 'kavita-heavy',
      industry: 'Manufacturing',
      city: 'Hyderabad',
    });

    await db.collection('member_profiles').insertOne({
      personId: 'usr_repeat_2',
      name: 'Rohan Verma',
      handle: 'rohan-verma',
      city: 'Hyderabad',
    });

    // Run first time
    const res1 = await reindexSearch(db, { logger: () => {} });
    expect(res1.companies).toBe(1);
    expect(res1.members).toBe(1);
    expect(await db.collection('search_documents').countDocuments()).toBe(2);

    // Run second time (upsert must not create duplicate entries)
    const res2 = await reindexSearch(db, { logger: () => {} });
    expect(res2.companies).toBe(1);
    expect(res2.members).toBe(1);
    expect(await db.collection('search_documents').countDocuments()).toBe(2);
  });

  it('integrates with MongoSearchIndex candidates query engine', async () => {
    await db.collection('organizations').insertOne({
      id: 'org_searchable_1',
      name: 'Charminar Steel Pipes',
      slug: 'charminar-steel',
      industry: 'Manufacturing',
      city: 'Hyderabad',
      plan: 'business',
      verifiedBadge: true,
      updatedAt: new Date().toISOString(),
    });

    await db.collection('company_profiles').insertOne({
      id: 'org_searchable_1',
      tenantId: 'org_searchable_1',
      status: 'active',
      seoIndexable: true,
      products: [{ name: 'Seamless stainless pipes' }],
    });

    await reindexSearch(db, { logger: () => {} });

    // Search for "steel"
    const candidates = await searchIndex.candidates(
      {
        words: ['steel'],
        includeMembersOnly: false,
      },
      10
    );

    expect(candidates.length).toBeGreaterThanOrEqual(1);
    expect(candidates[0]?.name).toBe('Charminar Steel Pipes');
    expect(candidates[0]?.tags).toContain('Seamless stainless pipes');
  });
});

