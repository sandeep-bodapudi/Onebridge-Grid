import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus, TenantContext } from '@onebridge/shared';
import { createApp } from '../src/app.js';
import type { CardsEnvConfig } from '../src/config/env.js';
import { createDraftCard } from '../src/domain/card.js';
import { MongoCardRepository } from '../src/infrastructure/mongo-card.repository.js';
import { MongoSeatReadModelRepository } from '../src/infrastructure/mongo-read-model.repositories.js';
import { FakeRevalidationNotifier } from '../src/infrastructure/revalidation-notifier.js';

const SERVICE_KEY = 'cards-internal-service-key-32chars';

describe('Card directory (internal, for analytics)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let app: INestApplication;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
    const envConfig: CardsEnvConfig = {
      nodeEnv: 'test',
      port: 4007,
      appUrl: 'http://localhost:3000',
      mongoUri: mongod.getUri(),
      webPublicUrl: 'http://localhost:3001',
      shortLinkBaseUrl: 'https://obg.in',
      internalServiceKey: SERVICE_KEY,
      revalidationSigningSecret: 'test-secret-at-least-32-characters-long',
    };
    app = await createApp({ envConfig, connectionHandle: handle, eventBus: new InMemoryEventBus(), revalidationNotifier: new FakeRevalidationNotifier() });
    await app.init();

    const now = new Date().toISOString();
    for (const tenantId of ['TENANT-DIR-A', 'TENANT-DIR-B']) {
      await TenantContext.run(tenantId, async () => {
        const seatId = `SEAT-${tenantId}`;
        await app.get(MongoCardRepository).save(createDraftCard({ tenantId, seatId, slug: `${tenantId}/p`, verifiedBadge: false }, now));
        await app.get(MongoSeatReadModelRepository).upsertIfNewer({
          seatId,
          tenantId,
          title: 'Sales Lead',
          branchId: 'branch-1',
          personId: 'person-1',
          status: 'active',
          aggregateVersion: 1,
          updatedAt: now,
        });
      });
    }
  }, 120000);

  afterAll(async () => {
    await app.close();
    await handle.close();
    await mongod.stop();
  });

  it('refuses a caller without the service key', async () => {
    await request(app.getHttpServer()).get('/internal/cards/directory?tenantId=TENANT-DIR-A').expect(401);
  });

  it('lists only the asked company, with owner, branch and a name', async () => {
    const res = await request(app.getHttpServer())
      .get('/internal/cards/directory?tenantId=TENANT-DIR-A')
      .set('x-service-key', SERVICE_KEY)
      .expect(200);

    expect(res.body.cards).toEqual([
      { cardId: 'SEAT-TENANT-DIR-A', seatId: 'SEAT-TENANT-DIR-A', personId: 'person-1', branchId: 'branch-1', personName: 'Sales Lead' },
    ]);
  });
});
