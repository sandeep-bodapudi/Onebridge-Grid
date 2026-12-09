import '../../../tests/setup-mongo.ts';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle } from '@onebridge/shared';
// @ts-expect-error plain script file without types
import { migrateLeadStatus } from '../../../scripts/migrate-lead-status.mjs';

describe('migrate-lead-status script', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);
  afterAll(async () => {
    await handle?.close();
    await mongod?.stop();
  });

  it('changes nothing in a dry run, then sets "new" once and leaves later runs alone', async () => {
    const leads = handle._getInternalDb().collection('leads');
    await leads.insertMany([
      { id: 'old1', createdAt: new Date('2026-01-01') },
      { id: 'old2', createdAt: new Date('2026-01-02') },
      { id: 'won', status: 'won', lastActivityAt: new Date('2026-02-01'), createdAt: new Date('2026-01-03') },
    ]);
    expect(await migrateLeadStatus(handle._getInternalDb(), { apply: false })).toMatchObject({ pending: 2, changed: 0 });
    expect(await leads.countDocuments({ status: { $exists: false } })).toBe(2);
    expect(await migrateLeadStatus(handle._getInternalDb(), { apply: true })).toMatchObject({ pending: 2, changed: 2 });
    expect(await leads.countDocuments({ status: 'new' })).toBe(2);
    expect((await leads.findOne({ id: 'won' }))?.status).toBe('won');
    expect(await migrateLeadStatus(handle._getInternalDb(), { apply: true })).toMatchObject({ pending: 0, changed: 0 });
  });
});
