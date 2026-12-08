import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectMongo, MongoConnectionHandle, InMemoryEventBus } from '@onebridge/shared';
import { StudentService } from '../src/application/student.service.js';
import { MongoStudentRepository } from '../src/infrastructure/mongo-student.repository.js';

describe('StudentService (F27 Student Plan)', () => {
  let mongod: MongoMemoryServer;
  let handle: MongoConnectionHandle;
  let studentRepo: MongoStudentRepository;
  let eventBus: InMemoryEventBus;
  let service: StudentService;
  let clock: Date;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    handle = await connectMongo(mongod.getUri());
  });

  afterAll(async () => {
    await handle.close();
    await mongod.stop();
  });

  beforeEach(async () => {
    clock = new Date('2026-11-24T12:00:00.000Z');
    eventBus = new InMemoryEventBus();
    await handle._getInternalDb().collection('students').deleteMany({});
    studentRepo = new MongoStudentRepository(handle);
    await studentRepo.createIndexes();

    service = new StudentService(
      studentRepo,
      eventBus,
      async () => {}, // mock email sender
      () => clock,
      '123456'
    );
  });

  it('sends a random code, refuses 123456, and stops after five wrong tries', async () => {
    let mailed = '';
    const real = new StudentService(studentRepo, eventBus, async (_to, _subject, body) => {
      mailed = /code is (\d{6})/.exec(body)![1]!;
    });
    const email = 'student@iitb.ac.in';
    const details = { email, institution: 'IIT Bombay', course: 'B.Tech', expectedGraduationYear: 2027 };
    await real.sendEmailOtp('person-real', details);
    const wrong = mailed === '123456' ? '654321' : '123456';
    for (let i = 0; i < 5; i += 1) {
      await expect(real.confirmEmailOtp('person-real', { email, code: wrong })).rejects.toThrowError(/invalid or has expired/i);
    }
    await expect(real.confirmEmailOtp('person-real', { email, code: mailed })).rejects.toThrowError(/invalid or has expired/i);

    await real.sendEmailOtp('person-real', details);
    await expect(real.confirmEmailOtp('person-real', { email, code: mailed })).resolves.toMatchObject({ status: 'email_confirmed' });
  });

  it('rejects freemail domains immediately with 400 Problem', async () => {
    await expect(
      service.sendEmailOtp('person-1', {
        email: 'student@gmail.com',
        institution: 'Indian Institute of Technology Bombay',
        course: 'B.Tech Computer Science',
        expectedGraduationYear: 2027,
      })
    ).rejects.toThrowError(/Freemail domains/i);
  });

  it('sends email OTP and completes full verification lifecycle with ops approval', async () => {
    // 1. Send OTP for legitimate college email
    const otpRes = await service.sendEmailOtp('person-1', {
      email: 'student@iitb.ac.in',
      institution: 'IIT Bombay',
      course: 'B.Tech Mechanical',
      expectedGraduationYear: 2027,
    });
    expect(otpRes.status).toBe('pending_email_confirmation');

    // 2. Confirm OTP with code (123456 mock)
    const confirmRes = await service.confirmEmailOtp('person-1', {
      email: 'student@iitb.ac.in',
      code: '123456',
    });
    expect(confirmRes.status).toBe('email_confirmed');

    // 3. Upload student ID card
    const student = await service.submitIdDocuments('person-1', {
      idDocumentUrl: 'https://media.onebridge.com/student-id-front.jpg',
      idBackDocumentUrl: 'https://media.onebridge.com/student-id-back.jpg',
      dpdpConsent: true,
    });
    expect(student.status).toBe('pending_review');
    expect(student.needsSeniorReview).toBe(false);
    expect(student.collegeEmailVerified).toBe(true);

    // 4. Ops reviewer approves
    const approved = await service.decideApplication(student.id, 'ops-reviewer-1', {
      decision: 'approve',
    });
    expect(approved.status).toBe('approved');
    expect(approved.studentId).toMatch(/^OB-S[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(approved.cardId).toBeDefined();

    // Verify domain event emitted
    const decidedEvts = eventBus.published.filter(
      (e) => e.type === 'student.verification_decided'
    );
    expect(decidedEvts).toHaveLength(1);
  });

  it('flags application for senior review when college lacks official email and secondary proof is provided', async () => {
    // 1. Submit documents with fallback bonafide certificate without email OTP
    const student = await service.submitIdDocuments('person-2', {
      idDocumentUrl: 'https://media.onebridge.com/id.jpg',
      secondProofDocumentUrl: 'https://media.onebridge.com/bonafide-letter.pdf',
      dpdpConsent: true,
      fallbackDetails: {
        institution: 'Rural Polytechnic Institute',
        course: 'Diploma Civil',
        expectedGraduationYear: 2026,
      },
    });

    expect(student.status).toBe('pending_review');
    expect(student.needsSeniorReview).toBe(true);
    expect(student.collegeEmailVerified).toBe(false);

    // 2. Appears in ops queue under senior review
    const queue = await service.listOpsQueue({ needsSeniorReview: true });
    expect(queue.some((s) => s.id === student.id)).toBe(true);
  });

  it('prevents multiple active student registrations for the same person', async () => {
    await service.sendEmailOtp('person-dup', {
      email: 'student@bits-pilani.ac.in',
      institution: 'BITS Pilani',
      course: 'M.Sc Physics',
      expectedGraduationYear: 2028,
    });

    await service.confirmEmailOtp('person-dup', {
      email: 'student@bits-pilani.ac.in',
      code: '123456',
    });

    await service.submitIdDocuments('person-dup', {
      idDocumentUrl: 'https://media.onebridge.com/bits-id.jpg',
      dpdpConsent: true,
    });

    // Attempting a second registration should fail with 409
    await expect(
      service.sendEmailOtp('person-dup', {
        email: 'other@bits-pilani.ac.in',
        institution: 'BITS Pilani',
        course: 'M.Sc Physics',
        expectedGraduationYear: 2028,
      })
    ).rejects.toThrowError(/already/i);
  });

  it('locks institution and course fields after verification approval', async () => {
    await service.sendEmailOtp('person-lock', {
      email: 'student@du.ac.in',
      institution: 'Delhi University',
      course: 'B.Com Honours',
      expectedGraduationYear: 2026,
    });
    await service.confirmEmailOtp('person-lock', {
      email: 'student@du.ac.in',
      code: '123456',
    });
    const sub = await service.submitIdDocuments('person-lock', {
      idDocumentUrl: 'https://media.onebridge.com/du-id.jpg',
      dpdpConsent: true,
    });

    // Before approval: can edit fields
    const updated = await service.patchStudentMe('person-lock', {
      course: 'B.Com Finance & Honours',
    });
    expect(updated.course).toBe('B.Com Finance & Honours');

    // Ops approves
    await service.decideApplication(sub.id, 'ops-reviewer', { decision: 'approve' });

    // After approval: editing institution or course is locked
    await expect(
      service.patchStudentMe('person-lock', {
        institution: 'Other University',
      })
    ).rejects.toThrowError(/locked/i);
  });

  it('purges ID documents 30 days after decision while preserving audit history', async () => {
    await service.sendEmailOtp('person-purge', {
      email: 'student@iitd.ac.in',
      institution: 'IIT Delhi',
      course: 'B.Tech Chemical',
      expectedGraduationYear: 2027,
    });
    await service.confirmEmailOtp('person-purge', {
      email: 'student@iitd.ac.in',
      code: '123456',
    });
    const sub = await service.submitIdDocuments('person-purge', {
      idDocumentUrl: 'https://media.onebridge.com/secret-id.jpg',
      idBackDocumentUrl: 'https://media.onebridge.com/secret-back.jpg',
      dpdpConsent: true,
    });

    await service.decideApplication(sub.id, 'ops-1', { decision: 'approve' });

    // Advance clock 31 days
    clock = new Date('2026-12-26T12:00:00.000Z');

    const purgedCount = await service.purgeExpiredDocuments();
    expect(purgedCount).toBe(1);

    const record = await studentRepo.findById(sub.id);
    expect(record?.idDocumentUrl).toBeUndefined();
    expect(record?.idBackDocumentUrl).toBeUndefined();
    expect(record?.idDocumentPurged).toBe(true);
    expect(record?.studentId).toBeDefined(); // student identity preserved
  });
});
