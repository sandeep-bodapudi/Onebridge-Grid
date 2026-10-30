import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { Db } from 'mongodb';
import { getFinancialYearCode } from '../domain/invoice.js';

export interface InvoiceCounterDoc {
  id: string;
  prefix: string;
  fyCode: string;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoInvoiceCounterRepository extends GlobalRepository<InvoiceCounterDoc> {
  constructor(dbOrHandle: Db | MongoConnectionHandle | unknown) {
    super(dbOrHandle as Db | MongoConnectionHandle, 'invoice_counters');
  }

  async getNextInvoiceNumber(prefix: string = 'OB', date: Date = new Date()): Promise<string> {
    const fyCode = getFinancialYearCode(date);
    const counterId = `${prefix}_${fyCode}`;

    const execute = async (): Promise<number> => {
      try {
        const res = await this.collection.findOneAndUpdate(
          { _id: counterId } as any,
          {
            $inc: { seq: 1 } as any,
            $set: { updatedAt: new Date(), id: counterId } as any,
            $setOnInsert: { prefix, fyCode, createdAt: new Date() } as any,
          },
          { upsert: true, returnDocument: 'after' }
        );
        return res?.seq ?? 1;
      } catch (err: any) {
        if (err?.code === 11000) {
          // Concurrent upsert race condition caught by _id primary index; retry update
          const retryRes = await this.collection.findOneAndUpdate(
            { _id: counterId } as any,
            {
              $inc: { seq: 1 } as any,
              $set: { updatedAt: new Date() } as any,
            },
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
