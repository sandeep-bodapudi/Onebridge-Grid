import { TenantScopedRepository, MongoConnectionHandle } from '@onebridge/shared';
import { BulkJobDoc } from '../domain/bulk-job.js';

type BulkJobFilter = NonNullable<Parameters<TenantScopedRepository<BulkJobDoc>['replaceOne']>[0]>;
type BulkJobInsertDoc = Parameters<TenantScopedRepository<BulkJobDoc>['insertOne']>[0];

export class MongoBulkJobRepository extends TenantScopedRepository<BulkJobDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'bulk_jobs');
  }

  async save(job: BulkJobDoc): Promise<BulkJobDoc> {
    const filter = { id: job.id } as BulkJobFilter;
    const existing = await this.findOne(filter);

    if (existing) {
      await this.replaceOne(filter, job);
    } else {
      await this.insertOne(job as BulkJobInsertDoc);
    }
    return job;
  }

  async findById(id: string): Promise<BulkJobDoc | null> {
    return this.findOne({ id } as BulkJobFilter);
  }
}
