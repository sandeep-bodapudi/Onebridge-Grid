import { ulid } from 'ulid';
import { EventBus, generateBase32StudentId } from '@onebridge/shared';
import { StudentProps, StudentStatus } from '../domain/student.js';
import { validateInstitutionEmailDomain } from '../domain/institution-allowlist.js';
import { MongoStudentRepository } from '../infrastructure/mongo-student.repository.js';
import { randomInt } from 'node:crypto';

export class StudentError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly title: string,
    message: string
  ) {
    super(message);
    this.name = 'StudentError';
  }
}

export interface SendEmailOtpInput {
  email: string;
  institution: string;
  course: string;
  expectedGraduationYear: number;
}

export interface ConfirmEmailOtpInput {
  email: string;
  code: string;
}

export interface SubmitIdDocumentsInput {
  idDocumentUrl: string;
  idBackDocumentUrl?: string;
  secondProofDocumentUrl?: string;
  dpdpConsent: boolean;
  fallbackDetails?: {
    institution: string;
    course: string;
    expectedGraduationYear: number;
  };
}

export interface PatchStudentInput {
  institution?: string;
  course?: string;
  expectedGraduationYear?: number;
}

export interface DecideStudentInput {
  decision: 'approve' | 'reject';
  reason?: string;
}

export type EmailSender = (to: string, subject: string, body: string) => Promise<void>;

export class StudentService {
  private otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

  constructor(
    private readonly studentRepo: MongoStudentRepository,
    private readonly eventBus: EventBus,
    private readonly emailSender: EmailSender = async () => {},
    private readonly now: () => Date = () => new Date(),
    /** Demo and test builds only (ENABLE_FAKE_OTP, refused in production). */
    private readonly fixedCode?: string
  ) {}

  async sendEmailOtp(personId: string, input: SendEmailOtpInput): Promise<{ status: string; message: string }> {
    const domainCheck = validateInstitutionEmailDomain(input.email);
    if (!domainCheck.allowed) {
      throw new StudentError(400, 'Invalid Institution Email', domainCheck.reason || 'Email domain is not permitted.');
    }

    const existing = await this.studentRepo.findByPersonId(personId);
    if (existing && (existing.status === 'approved' || existing.status === 'pending_review')) {
      throw new StudentError(409, 'Duplicate Registration', 'A student registration already exists for this person.');
    }

    const code = this.fixedCode ?? randomInt(100000, 1000000).toString();
    this.otpStore.set(`${personId}:${input.email.toLowerCase()}`, {
      code,
      expiresAt: this.now().getTime() + 15 * 60 * 1000,
      attempts: 0,
    });

    const studentData: StudentProps = {
      id: existing ? existing.id : ulid(),
      studentId: existing?.studentId || generateBase32StudentId(),
      personId,
      institution: input.institution.trim(),
      course: input.course.trim(),
      expectedGraduationYear: input.expectedGraduationYear,
      collegeEmail: input.email.trim().toLowerCase(),
      collegeEmailVerified: false,
      needsSeniorReview: false,
      status: 'pending_email' as StudentStatus,
      annualReverificationDue: new Date(this.now().getTime() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      dpdpConsentRecordedAt: this.now().toISOString(),
      dpdpNoticeVersion: '2026-v1',
      createdAt: existing ? existing.createdAt : this.now().toISOString(),
      updatedAt: this.now().toISOString(),
    };

    if (existing) {
      await this.studentRepo.updateStudent(existing.id, studentData);
    } else {
      await this.studentRepo.add(studentData);
    }

    await this.emailSender(
      input.email,
      'Your OneBridge Student Verification Code',
      `Your verification code is ${code}. Valid for 15 minutes.`
    );

    return {
      status: 'pending_email_confirmation',
      message: `Verification code sent to ${input.email}.`,
    };
  }

  async confirmEmailOtp(personId: string, input: ConfirmEmailOtpInput): Promise<{ status: string; message: string }> {
    const key = `${personId}:${input.email.toLowerCase()}`;
    const stored = this.otpStore.get(key);

    // Five tries per code, so six digits cannot be guessed.
    if (!stored || stored.expiresAt < this.now().getTime() || stored.attempts >= 5 || stored.code !== input.code) {
      if (stored) stored.attempts += 1;
      throw new StudentError(400, 'Invalid Code', 'The verification code is invalid or has expired.');
    }
    this.otpStore.delete(key);

    const student = await this.studentRepo.findByPersonId(personId);
    if (!student) {
      throw new StudentError(404, 'Not Found', 'Student registration not found.');
    }

    await this.studentRepo.updateStudent(student.id, {
      collegeEmailVerified: true,
      collegeEmailVerifiedAt: this.now().toISOString(),
      status: student.idDocumentUrl ? 'pending_review' : 'pending_id',
      updatedAt: this.now().toISOString(),
    });

    return {
      status: 'email_confirmed',
      message: 'College email successfully confirmed.',
    };
  }

  async submitIdDocuments(personId: string, input: SubmitIdDocumentsInput): Promise<StudentProps> {
    if (!input.dpdpConsent) {
      throw new StudentError(400, 'Consent Required', 'DPDP consent is required to process student verification.');
    }

    const student = await this.studentRepo.findByPersonId(personId);
    if (!student) {
      if (input.fallbackDetails) {
        // Fallback registration for institutions without official college email domain
        const newStudent: StudentProps = {
          id: ulid(),
          studentId: generateBase32StudentId(),
          personId,
          institution: input.fallbackDetails.institution.trim(),
          course: input.fallbackDetails.course.trim(),
          expectedGraduationYear: input.fallbackDetails.expectedGraduationYear,
          collegeEmailVerified: false,
          idDocumentUrl: input.idDocumentUrl,
          idBackDocumentUrl: input.idBackDocumentUrl,
          secondProofDocumentUrl: input.secondProofDocumentUrl,
          needsSeniorReview: true,
          status: 'pending_review',
          annualReverificationDue: new Date(this.now().getTime() + 365 * 24 * 60 * 60 * 1000).toISOString(),
          dpdpConsentRecordedAt: this.now().toISOString(),
          dpdpNoticeVersion: '2026-v1',
          createdAt: this.now().toISOString(),
          updatedAt: this.now().toISOString(),
        };
        return await this.studentRepo.add(newStudent);
      }
      throw new StudentError(404, 'Not Found', 'No student registration found. Please verify college email first.');
    }

    const needsSeniorReview = !student.collegeEmailVerified || Boolean(input.secondProofDocumentUrl);

    const updated = await this.studentRepo.updateStudent(student.id, {
      idDocumentUrl: input.idDocumentUrl,
      idBackDocumentUrl: input.idBackDocumentUrl,
      secondProofDocumentUrl: input.secondProofDocumentUrl,
      needsSeniorReview,
      status: 'pending_review',
      updatedAt: this.now().toISOString(),
    });

    return updated!;
  }

  async getStudentMe(personId: string): Promise<StudentProps | null> {
    return this.studentRepo.findByPersonId(personId);
  }

  async patchStudentMe(personId: string, input: PatchStudentInput): Promise<StudentProps> {
    const student = await this.studentRepo.findByPersonId(personId);
    if (!student) {
      throw new StudentError(404, 'Not Found', 'Student registration not found.');
    }

    if (student.status === 'approved') {
      if (input.institution && input.institution !== student.institution) {
        throw new StudentError(400, 'Locked Fields', 'Institution and course fields are locked once verification is approved.');
      }
      if (input.course && input.course !== student.course) {
        throw new StudentError(400, 'Locked Fields', 'Institution and course fields are locked once verification is approved.');
      }
    }

    const updated = await this.studentRepo.updateStudent(student.id, {
      ...(input.institution ? { institution: input.institution.trim() } : {}),
      ...(input.course ? { course: input.course.trim() } : {}),
      ...(input.expectedGraduationYear ? { expectedGraduationYear: input.expectedGraduationYear } : {}),
      updatedAt: this.now().toISOString(),
    });

    return updated!;
  }

  async listOpsQueue(filter?: { status?: string; needsSeniorReview?: boolean }): Promise<StudentProps[]> {
    return this.studentRepo.listOpsQueue(filter);
  }

  async decideApplication(id: string, reviewerPersonId: string, input: DecideStudentInput): Promise<StudentProps> {
    const student = await this.studentRepo.findById(id);
    if (!student) {
      throw new StudentError(404, 'Not Found', 'Student application not found.');
    }

    const nowIso = this.now().toISOString();

    if (input.decision === 'approve') {
      const studentId = student.studentId || generateBase32StudentId();
      const cardId = student.cardId || `card_${ulid().toLowerCase()}`;
      const annualReverificationDue = new Date(this.now().getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

      const approved = await this.studentRepo.updateStudent(id, {
        status: 'approved',
        studentId,
        cardId,
        annualReverificationDue,
        reviewedBy: reviewerPersonId,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      });

      await this.eventBus.publish({
        eventId: ulid(),
        type: 'student.verification_decided',
        version: '1.0.0',
        tenantId: 'global',
        occurredAt: nowIso,
        correlationId: ulid(),
        payload: {
          studentId,
          personId: student.personId,
          decision: 'approved',
          institution: student.institution,
          course: student.course,
          cardId,
          timestamp: nowIso,
        },
      });

      return approved!;
    }

    const rejected = await this.studentRepo.updateStudent(id, {
      status: 'rejected',
      rejectionReason: input.reason || 'Verification criteria not met.',
      reviewedBy: reviewerPersonId,
      reviewedAt: nowIso,
      updatedAt: nowIso,
    });

    await this.eventBus.publish({
      eventId: ulid(),
      type: 'student.verification_decided',
      version: '1.0.0',
      tenantId: 'global',
      occurredAt: nowIso,
      correlationId: ulid(),
      payload: {
        studentId: student.studentId,
        personId: student.personId,
        decision: 'rejected',
        reason: input.reason || 'Verification criteria not met.',
        institution: student.institution,
        course: student.course,
        timestamp: nowIso,
      },
    });

    return rejected!;
  }

  async purgeExpiredDocuments(): Promise<number> {
    const cutoff = new Date(this.now().getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const expired = await this.studentRepo.listExpiredUnpurgedDocuments(cutoff);

    let purgedCount = 0;
    for (const record of expired) {
      const nowIso = this.now().toISOString();
      await this.studentRepo.purgeDocuments(record.id, nowIso);

      await this.eventBus.publish({
        eventId: ulid(),
        type: 'student.id_purged',
        version: '1.0.0',
        tenantId: 'global',
        occurredAt: nowIso,
        correlationId: ulid(),
        payload: {
          studentId: record.studentId,
          personId: record.personId,
          purgedAt: nowIso,
        },
      });

      purgedCount++;
    }

    return purgedCount;
  }
}
