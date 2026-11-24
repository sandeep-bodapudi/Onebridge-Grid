import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { RelationshipProps, RelationshipType } from '../domain/relationship.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoRelationshipRepository extends GlobalRepository<RelationshipProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'relationships');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ fromTenantId: 1, toTenantId: 1, type: 1 }),
      this.collection.createIndex({ fromTenantId: 1, status: 1 }),
      this.collection.createIndex({ toTenantId: 1, status: 1 }),
      this.collection.createIndex({ fromSlug: 1, status: 1 }),
      this.collection.createIndex({ toSlug: 1, status: 1 }),
    ]);
  }

  async add(rel: RelationshipProps): Promise<RelationshipProps> {
    await this.collection.insertOne(rel as unknown as OptionalUnlessRequiredId<RelationshipProps>);
    return rel;
  }

  async findById(id: string): Promise<RelationshipProps | null> {
    const doc = await this.findOne({ id } as Filter<RelationshipProps>);
    return strip(doc);
  }

  async findActiveBetween(tenantA: string, tenantB: string, type: RelationshipType, reverseType: string): Promise<RelationshipProps | null> {
    const filter = {
      $or: [
        { fromTenantId: tenantA, toTenantId: tenantB, type, status: { $in: ['proposed', 'confirmed'] } },
        { fromTenantId: tenantB, toTenantId: tenantA, type: reverseType, status: { $in: ['proposed', 'confirmed'] } },
      ],
    } as Filter<RelationshipProps>;
    const doc = await this.findOne(filter);
    return strip(doc);
  }

  async updateRelationship(id: string, update: Partial<RelationshipProps>): Promise<RelationshipProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<RelationshipProps>,
      { $set: update } as UpdateFilter<RelationshipProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async listConfirmedForOrg(orgId: string): Promise<RelationshipProps[]> {
    const filter = {
      $or: [{ fromTenantId: orgId }, { toTenantId: orgId }],
      status: 'confirmed',
    } as Filter<RelationshipProps>;
    const docs = await this.collection.find(filter).toArray();
    return docs.map((d) => strip<RelationshipProps>(d)!).filter(Boolean);
  }

  async listConfirmedBySlug(slug: string): Promise<RelationshipProps[]> {
    const filter = {
      $or: [{ fromSlug: slug }, { toSlug: slug }],
      status: 'confirmed',
    } as Filter<RelationshipProps>;
    const docs = await this.collection.find(filter).toArray();
    return docs.map((d) => strip<RelationshipProps>(d)!).filter(Boolean);
  }

  async listProposals(tenantId: string): Promise<RelationshipProps[]> {
    const filter = {
      toTenantId: tenantId,
      status: 'proposed',
    } as Filter<RelationshipProps>;
    const docs = await this.collection.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map((d) => strip<RelationshipProps>(d)!).filter(Boolean);
  }

  async countConfirmedByTenant(tenantId: string): Promise<number> {
    return this.collection.countDocuments({
      $or: [{ fromTenantId: tenantId }, { toTenantId: tenantId }],
      status: 'confirmed',
    } as Filter<RelationshipProps>);
  }
}
