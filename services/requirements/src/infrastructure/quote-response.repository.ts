import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { QuoteResponseProps, QuoteStatus } from '../domain/quote-response.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoRequirementResponseRepository extends GlobalRepository<QuoteResponseProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'requirement_responses');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ requirementId: 1, supplierTenantId: 1 }, { unique: true }),
      this.collection.createIndex({ supplierTenantId: 1, submittedAt: -1 }),
      this.collection.createIndex({ requirementId: 1, submittedAt: -1 }),
    ]);
  }

  async add(quote: QuoteResponseProps): Promise<QuoteResponseProps> {
    await this.collection.insertOne(quote as unknown as OptionalUnlessRequiredId<QuoteResponseProps>);
    return quote;
  }

  async findById(id: string): Promise<QuoteResponseProps | null> {
    const doc = await this.findOne({ id } as Filter<QuoteResponseProps>);
    return strip(doc);
  }

  async findByRequirementAndSupplier(requirementId: string, supplierTenantId: string): Promise<QuoteResponseProps | null> {
    const doc = await this.findOne({ requirementId, supplierTenantId } as Filter<QuoteResponseProps>);
    return strip(doc);
  }

  async listByRequirement(requirementId: string): Promise<QuoteResponseProps[]> {
    const docs = await this.collection
      .find({ requirementId } as Filter<QuoteResponseProps>)
      .sort({ submittedAt: 1 })
      .toArray();
    return docs.map((d) => strip<QuoteResponseProps>(d)!).filter(Boolean);
  }

  async updateStatus(id: string, status: QuoteStatus): Promise<QuoteResponseProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<QuoteResponseProps>,
      { $set: { status, updatedAt: new Date().toISOString() } } as UpdateFilter<QuoteResponseProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async countMonthlyQuotes(supplierTenantId: string, sinceIso: string): Promise<number> {
    return this.collection.countDocuments({
      supplierTenantId,
      submittedAt: { $gte: sinceIso },
    } as Filter<QuoteResponseProps>);
  }
}
