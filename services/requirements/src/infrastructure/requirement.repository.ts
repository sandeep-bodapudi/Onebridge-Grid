import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { RequirementProps, RequirementMatchProps } from '../domain/requirement.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoRequirementRepository extends GlobalRepository<RequirementProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'requirements');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ buyerType: 1, buyerId: 1, createdAt: -1 }),
      this.collection.createIndex({ tenantId: 1, createdAt: -1 }),
      this.collection.createIndex({ deliveryCity: 1, industry: 1, status: 1, visibility: 1 }),
      this.collection.createIndex({ status: 1, expiresAt: 1 }),
    ]);
  }

  async add(req: RequirementProps): Promise<RequirementProps> {
    await this.collection.insertOne(req as unknown as OptionalUnlessRequiredId<RequirementProps>);
    return req;
  }

  async findById(id: string): Promise<RequirementProps | null> {
    const doc = await this.findOne({ id } as Filter<RequirementProps>);
    return strip(doc);
  }

  async updateRequirement(id: string, update: Partial<RequirementProps>): Promise<RequirementProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<RequirementProps>,
      { $set: update } as UpdateFilter<RequirementProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async incrementQuoteCount(id: string): Promise<void> {
    await this.collection.updateOne(
      { id } as Filter<RequirementProps>,
      { $inc: { quoteCount: 1 } } as unknown as UpdateFilter<RequirementProps>
    );
  }

  async listByBuyer(buyerType: string, buyerId: string): Promise<RequirementProps[]> {
    const filter = { buyerType, buyerId } as Filter<RequirementProps>;
    const docs = await this.collection.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map((d) => strip<RequirementProps>(d)!).filter(Boolean);
  }

  async listPublicBoard(city: string, industry: string, limit = 20, cursor?: string): Promise<RequirementProps[]> {
    const filter: Record<string, unknown> = {
      deliveryCity: city,
      industry,
      status: 'open',
      visibility: 'public',
    };
    if (cursor) {
      filter.createdAt = { $lt: cursor };
    }
    const docs = await this.collection
      .find(filter as Filter<RequirementProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => strip<RequirementProps>(d)!).filter(Boolean);
  }

  async findExpiredOpen(nowIso: string): Promise<RequirementProps[]> {
    const filter = {
      status: 'open',
      expiresAt: { $lte: nowIso },
    } as Filter<RequirementProps>;
    const docs = await this.collection.find(filter).toArray();
    return docs.map((d) => strip<RequirementProps>(d)!).filter(Boolean);
  }
}

export class MongoRequirementMatchRepository extends GlobalRepository<RequirementMatchProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'requirement_matches');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ requirementId: 1, tenantId: 1 }, { unique: true }),
      this.collection.createIndex({ tenantId: 1, createdAt: -1 }),
    ]);
  }

  async addMatches(matches: RequirementMatchProps[]): Promise<void> {
    if (!matches.length) return;
    await this.collection.insertMany(matches as unknown as Array<OptionalUnlessRequiredId<RequirementMatchProps>>, { ordered: false }).catch(() => {
      // Ignore duplicates
    });
  }

  async listMatchedRequirementIds(tenantId: string, limit = 20, cursor?: string): Promise<string[]> {
    const filter: Record<string, unknown> = { tenantId };
    if (cursor) {
      filter.createdAt = { $lt: cursor };
    }
    const docs = await this.collection
      .find(filter as Filter<RequirementMatchProps>)
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => d.requirementId);
  }

  async isMatched(requirementId: string, tenantId: string): Promise<boolean> {
    const doc = await this.findOne({ requirementId, tenantId } as Filter<RequirementMatchProps>);
    return doc !== null;
  }
}
