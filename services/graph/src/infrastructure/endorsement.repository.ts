import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { EndorsementProps } from '../domain/endorsement.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoEndorsementRepository extends GlobalRepository<EndorsementProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'endorsements');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ relationshipId: 1 }),
      this.collection.createIndex({ subjectTenantId: 1, status: 1, visibility: 1 }),
      this.collection.createIndex({ authorTenantId: 1 }),
    ]);
  }

  async add(endorsement: EndorsementProps): Promise<EndorsementProps> {
    await this.collection.insertOne(endorsement as unknown as OptionalUnlessRequiredId<EndorsementProps>);
    return endorsement;
  }

  async findById(id: string): Promise<EndorsementProps | null> {
    const doc = await this.findOne({ id } as Filter<EndorsementProps>);
    return strip(doc);
  }

  async findByRelationshipId(relationshipId: string): Promise<EndorsementProps | null> {
    const doc = await this.findOne({ relationshipId } as Filter<EndorsementProps>);
    return strip(doc);
  }

  async updateEndorsement(id: string, update: Partial<EndorsementProps>): Promise<EndorsementProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<EndorsementProps>,
      { $set: update } as UpdateFilter<EndorsementProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async listPublicForSubject(subjectTenantId: string): Promise<EndorsementProps[]> {
    const filter = {
      subjectTenantId,
      status: 'approved',
      visibility: 'public',
    } as Filter<EndorsementProps>;
    const docs = await this.collection.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map((d) => strip<EndorsementProps>(d)!).filter(Boolean);
  }

  async listForSubject(subjectTenantId: string): Promise<EndorsementProps[]> {
    const filter = {
      subjectTenantId,
    } as Filter<EndorsementProps>;
    const docs = await this.collection.find(filter).sort({ createdAt: -1 }).toArray();
    return docs.map((d) => strip<EndorsementProps>(d)!).filter(Boolean);
  }
}
