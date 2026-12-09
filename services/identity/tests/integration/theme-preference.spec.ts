import '../../../../tests/setup-mongo.ts';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, FakeEventBus } from '@onebridge/shared';
import { MongoPersonRepository } from '../../src/infrastructure/repositories/mongo-person.repository';
import { InMemoryMembershipRepository } from '../../src/infrastructure/repositories/in-memory-membership.repository';
import { KeyService } from '../../src/application/key.service';
import { RbacService } from '../../src/application/rbac.service';
import { NestMeController } from '../../src/presentation/nest-me.controller';
import type { TokenService } from '../../src/application/token.service';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('the look chosen in Settings is saved with the account', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let rbac: RbacService;
  let controller: NestMeController;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
    const people = new MongoPersonRepository(handle, new KeyService(TEST_KEY));
    await people.create({ userId: 'user_1', email: 'user@example.com', phone: '+919876500001', authProviders: ['password'] });
    rbac = new RbacService(new InMemoryMembershipRepository(), people, new FakeEventBus());
    const tokens = { verifyAccessToken: (token: string) => ({ sub: token }) } as unknown as TokenService;
    controller = new NestMeController(rbac, tokens);
  }, 120000);

  afterAll(async () => {
    if (handle) await handle.close();
    if (mongod) await mongod.stop();
  });

  it('follows the device until a choice is saved, then keeps it', async () => {
    expect((await rbac.getMe('user_1')).person.theme).toBeUndefined();
    expect(await controller.setPreferences({ theme: 'dark' }, 'Bearer user_1')).toEqual({ theme: 'dark' });
    expect((await rbac.getMe('user_1')).person.theme).toBe('dark');
    await controller.setPreferences({ theme: 'device' }, 'Bearer user_1');
    expect((await rbac.getMe('user_1')).person.theme).toBe('device');
  });

  it('refuses anything else, and refuses a missing sign-in', async () => {
    await expect(controller.setPreferences({ theme: 'purple' }, 'Bearer user_1')).rejects.toMatchObject({ response: { detail: 'Choose light, dark or device.' } });
    await expect(controller.setPreferences({}, 'Bearer user_1')).rejects.toMatchObject({ response: { detail: 'Choose light, dark or device.' } });
    await expect(controller.setPreferences({ theme: 'dark' }, undefined)).rejects.toMatchObject({ response: { detail: 'Missing or invalid Authorization header' } });
  });
});
