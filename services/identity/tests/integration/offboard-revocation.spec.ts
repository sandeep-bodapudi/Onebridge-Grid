import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle } from '@onebridge/shared';
import { createApp } from '../../src/app.js';
import { IdentityEnvConfig } from '../../src/config/env.js';
import { MongoSessionRepository } from '../../src/infrastructure/repositories/mongo-session.repository.js';
import { MongoMembershipRepository } from '../../src/infrastructure/repositories/mongo-membership.repository.js';

const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('F16 Access Revocation on Offboard (POST /internal/memberships/revoke)', () => {
  let mongod: MongoMemoryServer;
  let connectionHandle: MongoConnectionHandle;
  let app: INestApplication;
  let sessionRepo: MongoSessionRepository;
  let membershipRepo: MongoMembershipRepository;

  const INTERNAL_KEY = 'b'.repeat(32);
  const testConfig: IdentityEnvConfig = {
    nodeEnv: 'development',
    port: 4001,
    appUrl: 'http://localhost:3000',
    mongoUri: '',
    allowRemoteSeed: true,
    jwtSecret: 'a'.repeat(32),
    internalServiceKey: INTERNAL_KEY,
    encryptionKey: TEST_KEY,
    cookieSecure: false,
    cookiePath: '/auth',
    enableFakeOtp: true,
    enableFakeOauth: true,
  };

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    testConfig.mongoUri = mongod.getUri();
    connectionHandle = await connectMongo(mongod.getUri());

    app = await createApp({
      envConfig: testConfig,
      connectionHandle,
    });
    await app.init();

    sessionRepo = app.get(MongoSessionRepository);
    membershipRepo = app.get(MongoMembershipRepository);
  }, 120000);

  afterAll(async () => {
    if (app) await app.close();
    if (connectionHandle) await connectionHandle.close();
    if (mongod) await mongod.stop();
  });

  it('rejects revocation request without valid internal service key (401)', async () => {
    const res = await request(app.getHttpServer())
      .post('/internal/memberships/revoke')
      .send({ personId: 'P-1', orgId: 'ORG-1' });

    expect(res.status).toBe(401);
  });

  it('revokes membership, terminates active sessions and token families on offboarding', async () => {
    const personId = 'P-OFFBOARD-USER';
    const orgId = 'ORG-ONEBRIDGE';

    // 1. Seed membership
    await membershipRepo.save({
      id: 'MEM-OFFBOARD-1',
      personId,
      orgId,
      role: 'employee',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Verify membership exists
    const beforeRole = await request(app.getHttpServer())
      .get(`/internal/memberships/role?personId=${personId}&tenantId=${orgId}`)
      .set('x-service-key', INTERNAL_KEY);
    expect(beforeRole.status).toBe(200);
    expect(beforeRole.body.role).toBe('employee');

    // 2. Seed active session & family
    const sessionId = 'SESS-OFFBOARD-1';
    const familyId = 'FAM-OFFBOARD-1';
    await sessionRepo.saveFamily({
      familyId,
      userId: personId,
      currentRefreshTokenHash: 'hash-abc',
      usedRefreshTokenHashes: new Set(),
      isRevoked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await sessionRepo.saveSession({
      sessionId,
      familyId,
      userId: personId,
      deviceLabel: 'Employee MacBook',
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      isRevoked: false,
      ipAddress: '10.0.0.1',
    });

    // 3. Call POST /internal/memberships/revoke
    const revokeRes = await request(app.getHttpServer())
      .post('/internal/memberships/revoke')
      .set('x-service-key', INTERNAL_KEY)
      .send({ personId, orgId });

    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body).toMatchObject({
      revoked: true,
      revokedSessionsCount: expect.any(Number),
    });
    expect(revokeRes.body.revokedSessionsCount).toBeGreaterThanOrEqual(1);

    // 4. Verify membership is deleted / revoked
    const afterRole = await request(app.getHttpServer())
      .get(`/internal/memberships/role?personId=${personId}&tenantId=${orgId}`)
      .set('x-service-key', INTERNAL_KEY);
    expect(afterRole.status).toBe(404);

    // 5. Verify session & token family is revoked
    const revokedSession = await sessionRepo.findSessionById(sessionId);
    expect(revokedSession?.isRevoked).toBe(true);

    const revokedFamily = await sessionRepo.findFamilyById(familyId);
    expect(revokedFamily?.isRevoked).toBe(true);
  });
});
