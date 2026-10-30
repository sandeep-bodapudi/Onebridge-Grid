import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import { getFinancialYearCode } from '../domain/invoice.js';

export interface InvoiceCounterDoc {
  id: string;
  prefix: string;
  fyCode: string;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

type CounterFilter = NonNullable<Parameters<GlobalRepository<InvoiceCounterDoc>['findOne']>[0]>;

export class MongoInvoiceCounterRepository extends GlobalRepository<InvoiceCounterDoc> {
  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    super(dbOrHandle as MongoConnectionHandle, 'invoice_counters');
  }

  async getNextInvoiceNumber(prefix: string = 'OB', date: Date = new Date()): Promise<string> {
    const fyCode = getFinancialYearCode(date);
    const counterId = `${prefix}_${fyCode}`;

    const execute = async (): Promise<number> => {
      try {
        const res = await this.collection.findOneAndUpdate(
          { _id: counterId } as unknown as CounterFilter,
          {
            $inc: { seq: 1 },
            $set: { updatedAt: new Date(), id: counterId },
            $setOnInsert: { prefix, fyCode, createdAt: new Date() },
          } as unknown as Parameters<typeof this.collection.findOneAndUpdate>[1],
          { upsert: true, returnDocument: 'after' }
        );
        return res?.seq ?? 1;
      } catch (err: unknown) {
        const errorCode =
          typeof err === 'object' && err !== null && 'code' in err
            ? (err as { code?: number }).code
            : undefined;
        if (errorCode === 11000) {
          // Concurrent upsert race condition caught by _id primary index; retry update
          const retryRes = await this.collection.findOneAndUpdate(
            { _id: counterId } as unknown as CounterFilter,
            {
              $inc: { seq: 1 },
              $set: { updatedAt: new Date() },
            } as unknown as Parameters<typeof this.collection.findOneAndUpdate>[1],
            { returnDocument: 'after' }
          );
          return retryRes?.seq ?? 1;
        }
        throw err;
      }
    };

    const seq = await execute();
    const formattedSeq = String(seq).padStart(5, '0');
    return `${prefix}-${fyCode}-${formattedSeq}`;
  }

  async createIndexes(): Promise<void> {
    await this.collection.createIndex({ id: 1 }, { unique: true, sparse: true });
  }
}
