import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { connectMongo, MongoConnectionHandle, disconnectMongo, InMemoryEventBus, RequestAuthenticator, PlatformRole } from '@onebridge/shared';
import { createHmac } from 'node:crypto';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoStudentRepository } from '../src/infrastructure/mongo-student.repository.js';
import { MongoFeatureFlagRepository } from '../src/infrastructure/repositories/mongo-feature-flag.repository.js';
import { StudentService } from '../src/application/student.service.js';
import { FeatureFlagService } from '../src/application/feature-flag.service.js';
import { TokenService } from '../src/application/token.service.js';
import { StudentController } from '../src/presentation/student.controller.js';
import { OpsStudentController } from '../src/presentation/ops-student.controller.js';
import { HttpException, HttpStatus } from '@nestjs/common';

describe('StudentController & OpsStudentController (F27 Endpoints)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let studentRepo: MongoStudentRepository;
  let flagRepo: MongoFeatureFlagRepository;
  let studentService: StudentService;
  let flagService: FeatureFlagService;
  let tokenService: TokenService;
  let studentController: StudentController;
  let opsController: OpsStudentController;

  const jwtSecret = 'test-jwt-secret-at-least-32-chars-long-123456';
  const bearer = (sub: string, platformRoles?: PlatformRole[]) => {
    const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const body = `${b64({ alg: 'HS256' })}.${b64({ sub, type: 'access', exp: Math.floor(Date.now() / 1000) + 600, platformRoles })}`;
    return `Bearer ${body}.${createHmac('sha256', jwtSecret).update(body).digest('base64url')}`;
  };
  const personId = 'person_student_123';
  let validAuthHeader: string;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri(), 'test_identity_student_ctrl');

    studentRepo = new MongoStudentRepository(handle);
    await studentRepo.createIndexes();
    flagRepo = new MongoFeatureFlagRepository(handle);
    await flagRepo.ensureIndexes();

    const eventBus = new InMemoryEventBus();
    studentService = new StudentService(
      studentRepo,
      eventBus,
      async () => {},
      () => new Date('2026-11-24T12:00:00.000Z'),
      '123456'
    );
    flagService = new FeatureFlagService(flagRepo);

    // Mock TokenService for unit/presentation testing
    tokenService = {
      verifyAccessToken: (token: string) => {
        if (token === 'valid-token') {
          return { sub: personId, userId: personId };
        }
        throw new Error('Invalid token');
      },
    } as unknown as TokenService;

    studentController = new StudentController(studentService, flagService, tokenService);
    opsController = new OpsStudentController(
      studentService,
      new RequestAuthenticator({ jwtSecret, roleLookup: { getRole: async () => null }, trustTestHeaders: false })
    );

    validAuthHeader = 'Bearer valid-token';
  });

  afterAll(async () => {
    await disconnectMongo();
    if (mongod) await mongod.stop();
  });

  beforeEach(async () => {
    await handle._getInternalDb().collection('students').deleteMany({});
    await handle._getInternalDb().collection('feature_flags').deleteMany({});
  });

  it('rejects access with 403 when student_plan feature flag is disabled', async () => {
    await expect(
      studentController.verifyEmail(validAuthHeader, {
        email: 'test@iitb.ac.in',
        institution: 'IIT Bombay',
        course: 'B.Tech',
        expectedGraduationYear: 2027,
      })
    ).rejects.toThrow(HttpException);

    try {
      await studentController.verifyEmail(validAuthHeader, {
        email: 'test@iitb.ac.in',
        institution: 'IIT Bombay',
        course: 'B.Tech',
        expectedGraduationYear: 2027,
      });
    } catch (err: unknown) {
      const httpErr = err as HttpException;
      expect(httpErr.getStatus()).toBe(HttpStatus.FORBIDDEN);
      expect((httpErr.getResponse() as { detail?: string }).detail).toMatch(/disabled/i);
    }
  });

  it('enforces authentication with 401 on missing or invalid token', async () => {
    // Enable student_plan flag
    await flagService.setFlag({ key: 'student_plan', enabled: true, description: 'Student Plan' }, 'admin');

    await expect(
      studentController.verifyEmail(undefined, {
        email: 'test@iitb.ac.in',
        institution: 'IIT Bombay',
        course: 'B.Tech',
        expectedGraduationYear: 2027,
      })
    ).rejects.toThrow(HttpException);

    await expect(
      studentController.verifyEmail('Bearer bad-token', {
        email: 'test@iitb.ac.in',
        institution: 'IIT Bombay',
        course: 'B.Tech',
        expectedGraduationYear: 2027,
      })
    ).rejects.toThrow(HttpException);
  });

  it('completes student verification flow through controller endpoints and ops decision', async () => {
    // Enable student_plan flag
    await flagService.setFlag({ key: 'student_plan', enabled: true, description: 'Student Plan' }, 'admin');

    // 1. Verify email
    const emailRes = await studentController.verifyEmail(validAuthHeader, {
      email: 'student@iitb.ac.in',
      institution: 'IIT Bombay',
      course: 'B.Tech Computer Science',
      expectedGraduationYear: 2027,
    });
    expect(emailRes?.status).toBe('pending_email_confirmation');

    // 2. Confirm OTP
    const confirmRes = await studentController.confirmEmail(validAuthHeader, {
      email: 'student@iitb.ac.in',
      code: '123456',
    });
    expect(confirmRes?.status).toBe('email_confirmed');

    // 3. Submit ID
    const idRes = await studentController.verifyId(validAuthHeader, {
      idDocumentUrl: 'https://media.onebridge.com/id-front.jpg',
      idBackDocumentUrl: 'https://media.onebridge.com/id-back.jpg',
      dpdpConsent: true,
    });
    expect(idRes?.status).toBe('pending_review');

    // 4. Get me
    const me = await studentController.getMe(validAuthHeader);
    expect(me?.personId).toBe(personId);
    expect(me?.institution).toBe('IIT Bombay');

    // Only staff reviewers may see or decide the queue.
    await expect(opsController.listQueue(undefined)).rejects.toMatchObject({ status: 401 });
    await expect(opsController.listQueue(bearer(personId))).rejects.toMatchObject({ status: 403 });
    await expect(opsController.decide(idRes!.id, bearer(personId), { decision: 'approve' })).rejects.toMatchObject({ status: 403 });
    const reviewer = bearer('ops-user-1', ['ops_reviewer']);

    // 5. Ops list queue
    const queue = await opsController.listQueue(reviewer, 'pending_review');
    expect(queue).toHaveLength(1);
    expect(queue![0].id).toBe(idRes!.id);

    // 6. Ops approve
    const approved = await opsController.decide(idRes!.id, reviewer, {
      decision: 'approve',
    });
    expect(approved?.status).toBe('approved');
    expect(approved?.studentId).toMatch(/^OB-S[0-9A-HJKMNP-TV-Z]{6}$/);

    // 7. Ops purge
    const purgeRes = await opsController.purgeExpired(reviewer);
    expect(purgeRes?.purgedCount).toBe(0);
  });
});
