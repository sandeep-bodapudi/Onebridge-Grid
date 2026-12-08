import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { Ajv } from 'ajv';
import { load } from 'js-yaml';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { INestApplication } from '@nestjs/common';
import { connectMongo, MongoConnectionHandle, RequestAuthenticator } from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { loadAndValidateEnv } from '../src/config/env.js';

const spec = load(
  fs.readFileSync(path.resolve(import.meta.dirname, '../../../packages/api-contracts/openapi.yaml'), 'utf-8')
) as { components: { schemas: Record<string, { additionalProperties?: boolean }> } };

/** Passes only if the body has the contract's required fields and no field the contract does not name. */
function matchesContract(name: string, body: unknown) {
  const schemas = structuredClone(spec.components.schemas);
  for (const key of Object.keys(schemas).filter((k) => k.startsWith('Analytics'))) {
    schemas[key].additionalProperties = false;
  }
  const ajv = new Ajv({ strict: false, validateFormats: false });
  const validate = ajv.compile({ $ref: `#/components/schemas/${name}`, components: { schemas } });
  validate(body);
  expect(validate.errors ?? []).toEqual([]);
}

const TENANT = '01JACTENANTCONTRACT0000000';

describe('Analytics responses match the API contract', () => {
  let mongo: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let app: INestApplication;
  const authenticator = {
    authenticate: async () => ({ personId: 'owner-1', role: 'owner', tenantId: TENANT }),
  } as unknown as RequestAuthenticator;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    handle = await connectMongo(mongo.getUri(), 'test_analytics_contract');
    app = await createApp({
      envConfig: { ...loadAndValidateEnv(), nodeEnv: 'test' },
      connectionHandle: handle,
      requestAuthenticator: authenticator,
      cardDirectory: {
        listCards: async () => [
          { cardId: 'card-1', seatId: 'card-1', personName: 'Demo Person', branchName: 'Demo Branch' },
        ],
      },
    });
    await app.init();

    const view = (cardId: string, sourceTag?: string) => ({ eventType: 'card_viewed', cardId, tenantId: TENANT, sourceTag });
    await request(app.getHttpServer())
      .post('/analytics/events')
      .set('User-Agent', 'Mozilla/5.0')
      .send({
        events: [
          view('card-1'),
          view('card-1', 'a.$bad.tag'),
          { eventType: 'qr_scanned', cardId: 'card-1', tenantId: TENANT, sourceTag: 'qr' },
          view('card-nobody-owns'),
        ],
      })
      .expect(200);
  });

  afterAll(async () => {
    await app.close();
    await handle.close();
    await mongo.stop();
  });

  const get = async (url: string) => (await request(app.getHttpServer()).get(url).expect(200)).body;

  it('summary: counts each visit once across channels', async () => {
    const body = await get('/analytics/summary?period=30d');
    matchesContract('AnalyticsSummary', body);
    expect(body.period).toBe('30d');
    expect(body.totalViews).toBe(3);
    expect(body.sourceBreakdown).toEqual({ qr: 1, nfc: 0, direct: 2, social: 0 });
  });

  it('timeseries', async () => {
    const body = await get('/analytics/timeseries?period=7d');
    matchesContract('AnalyticsTimeseriesResponse', body);
    expect(body.points).toHaveLength(7);
  });

  it('leaderboard: named entries, only for cards the company has', async () => {
    const body = await get('/analytics/leaderboard?period=7d');
    matchesContract('AnalyticsLeaderboardResponse', body);
    expect(body.entries).toEqual([
      expect.objectContaining({ rank: 1, cardId: 'card-1', personName: 'Demo Person', views: 2 }),
    ]);
  });

  it('never stores the visitor address', async () => {
    await request(app.getHttpServer())
      .post('/analytics/events')
      .set('User-Agent', 'Mozilla/5.0')
      .set('X-Forwarded-For', '203.0.113.77')
      .send({ events: [{ eventType: 'card_viewed', cardId: 'card-1', tenantId: TENANT }] })
      .expect(200);
    const db = handle._getInternalDb();
    for (const { name } of await db.listCollections().toArray()) {
      expect(JSON.stringify(await db.collection(name).find().toArray())).not.toContain('203.0.113.77');
    }
  });
});

describe('Visitor hash salt', () => {
  it('is not the one written in the source code in production', () => {
    const before = { ...process.env };
    process.env.NODE_ENV = 'production';
    process.env.INTERNAL_SERVICE_KEY = 'k'.repeat(48);
    process.env.JWT_SECRET = 'j'.repeat(48);
    delete process.env.ANALYTICS_SALT;
    try {
      expect(loadAndValidateEnv().analyticsSalt).not.toBe('onebridge_analytics_salt_2026');
    } finally {
      process.env = before;
    }
  });
});
