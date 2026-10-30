import { TenantScopedRepository, MongoConnectionHandle } from '@onebridge/shared';
import { ImportJobDoc } from '../domain/import-job.js';

type ImportJobFilter = NonNullable<Parameters<TenantScopedRepository<ImportJobDoc>['replaceOne']>[0]>;
type ImportJobInsertDoc = Parameters<TenantScopedRepository<ImportJobDoc>['insertOne']>[0];

export class MongoImportJobRepository extends TenantScopedRepository<ImportJobDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'import_jobs');
  }

  async save(job: ImportJobDoc): Promise<ImportJobDoc> {
    const filter = { id: job.id } as ImportJobFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      job.updatedAt = new Date();
      await this.replaceOne(filter, job);
    } else {
      await this.insertOne(job as ImportJobInsertDoc);
    }
    return job;
  }

  async findById(id: string): Promise<ImportJobDoc | null> {
    return this.findOne({ id } as ImportJobFilter);
  }

  async findCompletedByFileHash(fileHash: string): Promise<ImportJobDoc | null> {
    return this.findOne({ fileHash, status: 'completed' } as ImportJobFilter);
  }

  async updateJob(id: string, partial: Partial<ImportJobDoc>): Promise<ImportJobDoc | null> {
    const filter = { id } as ImportJobFilter;
    const existing = await this.findOne(filter);
    if (!existing) return null;

    const updated: ImportJobDoc = {
      ...existing,
      ...partial,
      updatedAt: new Date(),
    };
    await this.replaceOne(filter, updated);
    return updated;
  }
}
