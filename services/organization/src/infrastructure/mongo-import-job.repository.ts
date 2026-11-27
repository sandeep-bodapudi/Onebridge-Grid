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

  /** Atomically transitions a pending import job to processing; returns null if already claimed. */
  async claimPendingJob(id: string): Promise<ImportJobDoc | null> {
    const filter = { id, status: 'pending' } as ImportJobFilter;
    const update = {
      $set: {
        status: 'processing' as const,
        updatedAt: new Date(),
      },
    } as unknown as Parameters<typeof this.findOneAndUpdate>[1];
    const options = {
      returnDocument: 'after',
    } as Parameters<typeof this.findOneAndUpdate>[2];

    const result = await this.findOneAndUpdate(filter, update, options);
    if (!result) return null;
    return 'id' in result
      ? (result as ImportJobDoc)
      : ((result as unknown as { value?: ImportJobDoc | null }).value ?? null);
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
