import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { INestApplication } from '@nestjs/common';
import {
  connectMongo,
  MongoConnectionHandle,
  InMemoryEventBus,
  RequestAuthenticator,
} from '@onebridge/shared';
import { createApp } from '../src/app.js';
import { ModerationEnvConfig } from '../src/config/env.js';

describe('N09 Moderation, Reporting and Blocking Service', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;
  let app: INestApplication;
  let eventBus: InMemoryEventBus;

  const testSecret = 'test-internal-key-999';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    connectionHandle = await connectMongo(mongod.getUri());
    eventBus = new InMemoryEventBus();

    const envConfig: ModerationEnvConfig = {
      nodeEnv: 'test',
      port: 4009,
      mongoUri: mongod.getUri(),
      identityApiUrl: 'http://localhost:4001',
      internalServiceKey: testSecret,
      jwtSecret: 'moderation-test-jwt-secret-at-least-32-chars-long!',
    };

    const mockAuthenticator = {
      authenticate: async (headers: Record<string, string | string[] | undefined>) => {
        const userId = (headers['x-user-id'] as string) || (headers['authorization'] ? 'test-user-1' : undefined);
        const rolesHeader = headers['x-platform-roles'] as string | undefined;
        const platformRoles = rolesHeader ? rolesHeader.split(',').map((s) => s.trim()) : undefined;
        return {
          personId: userId,
          tenantId: headers['x-tenant-id'] as string | undefined,
          platformRoles,
          via: 'test-headers' as const,
        };
      },
    };

    app = await createApp({
      envConfig,
      connectionHandle,
      eventBus,
      requestAuthenticator: mockAuthenticator as unknown as RequestAuthenticator,
    });

    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (connectionHandle) await connectionHandle.close();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    eventBus.published.length = 0;
    const db = connectionHandle._getInternalDb();
    await db.collection('reports').deleteMany({});
    await db.collection('blocks').deleteMany({});
    await db.collection('moderation_actions').deleteMany({});
    await db.collection('appeals').deleteMany({});
  });

  it('1. POST /reports: accepts anonymous and authenticated reports, sets priority by reason, emits event', async () => {
    // High priority: scam report
    const resHigh = await request(app.getHttpServer())
      .post('/reports')
      .send({
        targetType: 'member',
        targetId: 'bad-actor-1',
        reason: 'scam',
        details: 'Attempted advance fee payment scam',
      });

    expect(resHigh.status).toBe(201);
    expect(resHigh.body.priority).toBe('high');
    expect(resHigh.body.status).toBe('open');
    expect(resHigh.body.reporterPersonId).toBeUndefined(); // anonymous guarantee

    // Normal priority: spam report
    const resNormal = await request(app.getHttpServer())
      .post('/reports')
      .set('x-user-id', 'reporter-person-1')
      .send({
        targetType: 'message',
        targetId: 'msg-999',
        reason: 'spam',
        details: 'Sending unsolicited bulk promotions',
      });

    expect(resNormal.status).toBe(201);
    expect(resNormal.body.priority).toBe('normal');
    expect(resNormal.body.reporterPersonId).toBeUndefined(); // stripped from output

    // Check event bus published
    const reportedEvents = eventBus.published.filter((e) => e.type === 'moderation.reported');
    expect(reportedEvents.length).toBe(2);
    expect((reportedEvents[0].payload as Record<string, unknown>).reason).toBe('scam');
    expect((reportedEvents[0].payload as Record<string, unknown>).priority).toBe('high');
  });

  it('2. POST /blocks: enforces bilateral block between members, rejects blocking self', async () => {
    // Cannot block self
    const selfRes = await request(app.getHttpServer())
      .post('/blocks')
      .set('x-user-id', 'user-alice')
      .send({ blockedPersonId: 'user-alice' });

    expect(selfRes.status).toBe(400);

    // Alice blocks Bob
    const blockRes = await request(app.getHttpServer())
      .post('/blocks')
      .set('x-user-id', 'user-alice')
      .send({ blockedPersonId: 'user-bob', reason: 'Unsolicited messages' });

    expect(blockRes.status).toBe(201);
    expect(blockRes.body.blockerPersonId).toBe('user-alice');
    expect(blockRes.body.blockedPersonId).toBe('user-bob');
    const blockId = blockRes.body.id;

    // List Alice blocks
    const listRes = await request(app.getHttpServer())
      .get('/me/blocks')
      .set('x-user-id', 'user-alice');

    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBe(1);
    expect(listRes.body.items[0].blockedPersonId).toBe('user-bob');

    // Bilateral internal check: both directions must return isBlocked: true!
    const check1 = await request(app.getHttpServer())
      .get('/internal/blocks/check?personA=user-alice&personB=user-bob')
      .set('x-service-key', testSecret);
    expect(check1.status).toBe(200);
    expect(check1.body.isBlocked).toBe(true);

    const check2 = await request(app.getHttpServer())
      .get('/internal/blocks/check?personA=user-bob&personB=user-alice')
      .set('x-service-key', testSecret);
    expect(check2.status).toBe(200);
    expect(check2.body.isBlocked).toBe(true);

    // Unblock
    const unblockRes = await request(app.getHttpServer())
      .delete(`/blocks/${blockId}`)
      .set('x-user-id', 'user-alice');
    expect(unblockRes.status).toBe(204);

    // Bilateral check should now be false
    const checkAfter = await request(app.getHttpServer())
      .get('/internal/blocks/check?personA=user-alice&personB=user-bob')
      .set('x-service-key', testSecret);
    expect(checkAfter.body.isBlocked).toBe(false);
  });

  it('3. /ops/moderation/queue: enforces ops_reviewer platform role and sorts high priority first', async () => {
    // 1 report normal, 1 report high
    await request(app.getHttpServer()).post('/reports').send({
      targetType: 'company',
      targetId: 'org-spam',
      reason: 'spam',
    });
    await request(app.getHttpServer()).post('/reports').send({
      targetType: 'company',
      targetId: 'org-scam',
      reason: 'fraud',
    });

    // Access without role: 403 Forbidden
    const unauthRes = await request(app.getHttpServer())
      .get('/ops/moderation/queue')
      .set('x-user-id', 'regular-member');
    expect(unauthRes.status).toBe(403);

    // Access with ops_reviewer role: 200 OK
    const opsRes = await request(app.getHttpServer())
      .get('/ops/moderation/queue')
      .set('x-user-id', 'reviewer-1')
      .set('x-platform-roles', 'ops_reviewer');

    expect(opsRes.status).toBe(200);
    expect(opsRes.body.total).toBe(2);
    // Scam/fraud should be first because priority is high
    expect(opsRes.body.items[0].targetId).toBe('org-scam');
    expect(opsRes.body.items[0].priority).toBe('high');
  });

  it('4. Actions & Appeals: enforces reviewer independence on appeal decision', async () => {
    // Reviewer 1 takes moderation action
    const actionRes = await request(app.getHttpServer())
      .post('/ops/moderation/actions')
      .set('x-user-id', 'reviewer-pete')
      .set('x-platform-roles', 'ops_reviewer')
      .send({
        targetType: 'member',
        targetId: 'member-charlie',
        actionType: 'temporary_suspension',
        reason: 'Violation of Community Rule 3: Harassment',
        notes: 'Suspended for 7 days',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });

    expect(actionRes.status).toBe(201);
    const actionId = actionRes.body.id;

    // Charlie submits an appeal
    const appealRes = await request(app.getHttpServer())
      .post('/appeals')
      .set('x-user-id', 'member-charlie')
      .send({
        moderationActionId: actionId,
        reason: 'Misunderstanding, the conversation was mutually agreed business banter.',
      });

    expect(appealRes.status).toBe(201);
    const appealId = appealRes.body.id;

    // Reviewer Pete (original reviewer) tries to decide the appeal -> 403 Forbidden (Independence violation!)
    const selfDecideRes = await request(app.getHttpServer())
      .post(`/ops/moderation/appeals/${appealId}/decide`)
      .set('x-user-id', 'reviewer-pete')
      .set('x-platform-roles', 'ops_reviewer')
      .send({
        decision: 'rejected',
        notes: 'I stand by my decision',
      });

    expect(selfDecideRes.status).toBe(403);
    expect(selfDecideRes.body.detail).toContain('Independence violation');

    // Reviewer Nina (different reviewer) decides the appeal -> 200 OK!
    const independentDecideRes = await request(app.getHttpServer())
      .post(`/ops/moderation/appeals/${appealId}/decide`)
      .set('x-user-id', 'reviewer-nina')
      .set('x-platform-roles', 'ops_reviewer')
      .send({
        decision: 'approved',
        notes: 'Context reviewed, penalty lifted with a formal warning instead.',
      });

    expect(independentDecideRes.status).toBe(200);
    expect(independentDecideRes.body.status).toBe('approved');
    expect(independentDecideRes.body.decisionNotes).toContain('Context reviewed');

    // Verify appeal.decided event was emitted
    const decidedEvents = eventBus.published.filter((e) => e.type === 'appeal.decided');
    expect(decidedEvents.length).toBe(1);
    expect((decidedEvents[0].payload as Record<string, unknown>).decidedBy).toBe('reviewer-nina');
  });
});
