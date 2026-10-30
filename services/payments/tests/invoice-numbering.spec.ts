import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import { MongoInvoiceCounterRepository } from '../src/infrastructure/mongo-invoice-counter.repository.js';
import { getFinancialYearCode } from '../src/domain/invoice.js';

describe('Invoice Gap-Free FY Numbering (F18)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let counterRepo: MongoInvoiceCounterRepository;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_invoice_counters');
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('invoice_counters').deleteMany({});
    counterRepo = new MongoInvoiceCounterRepository(handle);
  });

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  it('determines Indian financial year code correctly', () => {
    // April 1, 2026 -> FY 2026-27 -> '2627'
    expect(getFinancialYearCode(new Date('2026-04-01T00:00:00Z'))).toBe('2627');
    // October 30, 2026 -> FY 2026-27 -> '2627'
    expect(getFinancialYearCode(new Date('2026-10-30T00:00:00Z'))).toBe('2627');
    // March 31, 2027 -> FY 2026-27 -> '2627'
    expect(getFinancialYearCode(new Date('2027-03-31T23:59:59Z'))).toBe('2627');
    // April 1, 2027 -> FY 2027-28 -> '2728'
    expect(getFinancialYearCode(new Date('2027-04-01T00:00:00Z'))).toBe('2728');
  });

  it('generates strictly sequential, gap-free invoice numbers', async () => {
    const fyDate = new Date('2026-10-30T10:00:00Z');
    const num1 = await counterRepo.getNextInvoiceNumber('OB', fyDate);
    const num2 = await counterRepo.getNextInvoiceNumber('OB', fyDate);
    const num3 = await counterRepo.getNextInvoiceNumber('OB', fyDate);

    expect(num1).toBe('OB-2627-00001');
    expect(num2).toBe('OB-2627-00002');
    expect(num3).toBe('OB-2627-00003');
  });

  it('generates sequential credit note numbers with CN prefix', async () => {
    const fyDate = new Date('2026-10-30T10:00:00Z');
    const cn1 = await counterRepo.getNextInvoiceNumber('CN', fyDate);
    const cn2 = await counterRepo.getNextInvoiceNumber('CN', fyDate);

    expect(cn1).toBe('CN-2627-00001');
    expect(cn2).toBe('CN-2627-00002');
  });

  it('guarantees unique and gap-free numbers under 20 concurrent requests', async () => {
    const fyDate = new Date('2026-10-30T10:00:00Z');
    const promises = Array.from({ length: 20 }, () =>
      counterRepo.getNextInvoiceNumber('OB', fyDate)
    );

    const results = await Promise.all(promises);
    expect(results).toHaveLength(20);

    // All must be unique
    const uniqueNumbers = new Set(results);
    expect(uniqueNumbers.size).toBe(20);

    // All must follow OB-2627-00001 ... OB-2627-00020
    const sequenceNums = results
      .map((n) => parseInt(n.replace('OB-2627-', ''), 10))
      .sort((a, b) => a - b);

    expect(sequenceNums[0]).toBe(1);
    expect(sequenceNums[19]).toBe(20);
    for (let i = 0; i < 20; i++) {
      expect(sequenceNums[i]).toBe(i + 1);
    }
  });
});
