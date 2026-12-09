import { TenantScopedRepository, MongoConnectionHandle } from '@onebridge/shared';

interface SummaryRunDoc {
  tenantId: string;
  date: string;
  sentAt: Date;
  [key: string]: unknown;
}

/** One record per company per India date, so the morning summary goes out once even with several server processes. */
export class MongoLeadSummaryRunRepository extends TenantScopedRepository<SummaryRunDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'lead_summary_runs');
  }

  async ensureIndexes(): Promise<void> {
    try {
      await this.collection.createIndex({ tenantId: 1, date: 1 }, { unique: true, name: 'uniq_lead_summary_day' });
    } catch {
      // Already there
    }
  }

  /** True the first time it is called for this company and date, false after that. */
  async claim(date: string): Promise<boolean> {
    try {
      await this.insertOne({ tenantId: this.getActiveTenantId(), date, sentAt: new Date() } as unknown as Parameters<typeof this.insertOne>[0]);
      return true;
    } catch {
      return false;
    }
  }
}
