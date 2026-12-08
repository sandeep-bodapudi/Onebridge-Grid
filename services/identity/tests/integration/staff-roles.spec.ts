import '../../../../tests/setup-mongo.ts';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import { MongoPersonRepository } from '../../src/infrastructure/repositories/mongo-person.repository';
import { KeyService } from '../../src/application/key.service';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('staff roles in the database', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  it('keeps staff roles through save, load and update, and gives none to anyone else', async () => {
    const people = new MongoPersonRepository(handle, new KeyService(TEST_KEY));
    await people.create({ userId: 'staff_1', email: 'staff@example.com', authProviders: ['password'], platformRoles: ['support'] });
    await people.create({ userId: 'user_1', email: 'user@example.com', authProviders: ['password'] });

    const staff = await people.findById('staff_1');
    expect(staff?.platformRoles).toEqual(['support']);
    await people.update({ ...staff!, name: 'Renamed' });
    expect((await people.findByEmail('staff@example.com'))?.platformRoles).toEqual(['support']);
    expect((await people.findById('user_1'))?.platformRoles).toBeUndefined();
  });
});
