import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Filter, UpdateFilter, OptionalUnlessRequiredId } from '@onebridge/shared';
import { StudentProps } from '../domain/student.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
}

export class MongoStudentRepository extends GlobalRepository<StudentProps> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'students');
  }

  async createIndexes(): Promise<void> {
    await Promise.all([
      this.collection.createIndex({ id: 1 }, { unique: true }),
      this.collection.createIndex({ studentId: 1 }, { unique: true, sparse: true }),
      this.collection.createIndex({ personId: 1 }, { unique: true }),
      this.collection.createIndex({ collegeEmail: 1 }, { sparse: true }),
      this.collection.createIndex({ status: 1, needsSeniorReview: 1, createdAt: 1 }),
      this.collection.createIndex({ reviewedAt: 1, idDocumentPurged: 1 }),
    ]);
  }

  async add(student: StudentProps): Promise<StudentProps> {
    await this.collection.insertOne(student as unknown as OptionalUnlessRequiredId<StudentProps>);
    return student;
  }

  async findById(id: string): Promise<StudentProps | null> {
    const doc = await this.findOne({ id } as Filter<StudentProps>);
    return strip(doc);
  }

  async findByPersonId(personId: string): Promise<StudentProps | null> {
    const doc = await this.findOne({ personId } as Filter<StudentProps>);
    return strip(doc);
  }

  async findByStudentId(studentId: string): Promise<StudentProps | null> {
    const doc = await this.findOne({ studentId } as Filter<StudentProps>);
    return strip(doc);
  }

  async updateStudent(id: string, update: Partial<StudentProps>): Promise<StudentProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<StudentProps>,
      { $set: update } as UpdateFilter<StudentProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async listOpsQueue(filter?: { status?: string; needsSeniorReview?: boolean }): Promise<StudentProps[]> {
    const q: Record<string, unknown> = {};
    if (filter?.status) {
      q.status = filter.status;
    } else {
      q.status = { $in: ['pending_review', 'pending_email', 'pending_id'] };
    }
    if (filter?.needsSeniorReview !== undefined) {
      q.needsSeniorReview = filter.needsSeniorReview;
    }
    const docs = await this.collection
      .find(q as Filter<StudentProps>)
      .sort({ needsSeniorReview: -1, createdAt: 1 })
      .toArray();
    return docs.map((d) => strip<StudentProps>(d)!).filter(Boolean);
  }

  async purgeDocuments(id: string, nowIso: string): Promise<StudentProps | null> {
    const res = await this.collection.findOneAndUpdate(
      { id } as Filter<StudentProps>,
      {
        $unset: {
          idDocumentUrl: '',
          idBackDocumentUrl: '',
          secondProofDocumentUrl: '',
        },
        $set: {
          idDocumentPurged: true,
          idDocumentPurgedAt: nowIso,
          updatedAt: nowIso,
        },
      } as UpdateFilter<StudentProps>,
      { returnDocument: 'after' }
    );
    return strip(res);
  }

  async listExpiredUnpurgedDocuments(beforeIso: string): Promise<StudentProps[]> {
    const q: Record<string, unknown> = {
      reviewedAt: { $lt: beforeIso },
      idDocumentPurged: { $ne: true },
    };
    const docs = await this.collection.find(q as Filter<StudentProps>).toArray();
    return docs.map((d) => strip<StudentProps>(d)!).filter(Boolean);
  }
}
