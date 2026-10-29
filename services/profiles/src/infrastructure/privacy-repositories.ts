import { GlobalRepository, MongoConnectionHandle, Filter } from '@onebridge/shared';
import {
  PrivacySettingsDoc,
  DataExportDoc,
  DeletionRequestDoc,
  GrievanceDoc,
} from '../domain/privacy.js';

type Doc<T> = T & { _id?: unknown };

function strip<T>(doc: Doc<T> | null): T | null {
  if (!doc) return null;
  const { _id: _ignored, ...rest } = doc as Doc<T> & Record<string, unknown>;
  return rest as unknown as T;
}

export class MongoPrivacySettingsRepository extends GlobalRepository<PrivacySettingsDoc> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'privacy_settings');
  }

  async findByPersonId(personId: string): Promise<PrivacySettingsDoc | null> {
    return strip(await this.findOne({ personId } as Filter<PrivacySettingsDoc>));
  }

  async save(settings: PrivacySettingsDoc): Promise<PrivacySettingsDoc> {
    await this.collection.replaceOne(
      { personId: settings.personId } as Filter<PrivacySettingsDoc>,
      settings,
      { upsert: true }
    );
    return settings;
  }

  async deleteForPerson(personId: string): Promise<void> {
    await this.deleteOne({ personId } as Filter<PrivacySettingsDoc>);
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ personId: 1 }, { unique: true });
  }
}

export class MongoDataExportRepository extends GlobalRepository<DataExportDoc> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'data_exports');
  }

  async findById(id: string): Promise<DataExportDoc | null> {
    return strip(await this.findOne({ id } as Filter<DataExportDoc>));
  }

  async listForPerson(personId: string): Promise<DataExportDoc[]> {
    return (await this.find({ personId } as Filter<DataExportDoc>))
      .map((d) => strip(d as Doc<DataExportDoc>)!)
      .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
  }

  async save(exportDoc: DataExportDoc): Promise<DataExportDoc> {
    await this.collection.replaceOne(
      { id: exportDoc.id } as Filter<DataExportDoc>,
      exportDoc,
      { upsert: true }
    );
    return exportDoc;
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ personId: 1 });
  }
}

export class MongoDeletionRequestRepository extends GlobalRepository<DeletionRequestDoc> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'deletion_requests');
  }

  async findActiveByPersonId(personId: string): Promise<DeletionRequestDoc | null> {
    return strip(
      await this.findOne({ personId, status: 'scheduled' } as Filter<DeletionRequestDoc>)
    );
  }

  async findLatestByPersonId(personId: string): Promise<DeletionRequestDoc | null> {
    const list = await this.find({ personId } as Filter<DeletionRequestDoc>);
    if (!list.length) return null;
    return strip(
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] as Doc<DeletionRequestDoc>
    );
  }

  async save(req: DeletionRequestDoc): Promise<DeletionRequestDoc> {
    await this.collection.replaceOne(
      { id: req.id } as Filter<DeletionRequestDoc>,
      req,
      { upsert: true }
    );
    return req;
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ personId: 1, status: 1 });
  }
}

export class MongoGrievanceRepository extends GlobalRepository<GrievanceDoc> {
  constructor(handle: MongoConnectionHandle) {
    super(handle, 'grievances');
  }

  async findById(id: string): Promise<GrievanceDoc | null> {
    return strip(await this.findOne({ id } as Filter<GrievanceDoc>));
  }

  async save(grievance: GrievanceDoc): Promise<GrievanceDoc> {
    await this.collection.replaceOne(
      { id: grievance.id } as Filter<GrievanceDoc>,
      grievance,
      { upsert: true }
    );
    return grievance;
  }

  async listAll(): Promise<GrievanceDoc[]> {
    return (await this.find({} as Filter<GrievanceDoc>))
      .map((d) => strip(d as Doc<GrievanceDoc>)!)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createIndexes(): Promise<void> {
    await this.createIndex({ id: 1 }, { unique: true });
    await this.createIndex({ status: 1 });
  }
}
