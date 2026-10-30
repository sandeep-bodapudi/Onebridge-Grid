import crypto from 'node:crypto';
import { ulid } from 'ulid';
import type { EventBus } from '@onebridge/shared';
import { MongoImpersonationRepository } from '../infrastructure/repositories/mongo-impersonation.repository.js';
import type { ImpersonationSession, CreateImpersonationInput } from '../domain/impersonation.js';

export class ImpersonationError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly title: string,
    message: string
  ) {
    super(message);
    this.name = 'ImpersonationError';
  }
}

export class ImpersonationService {
  constructor(
    private readonly repo: MongoImpersonationRepository,
    private readonly jwtSecret: string,
    private readonly eventBus?: EventBus
  ) {}

  private base64UrlEncode(str: string): string {
    return Buffer.from(str)
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  }

  private signImpersonationJwt(payload: Record<string, unknown>, expiresInSeconds: number): string {
    const header = { alg: 'HS256', typ: 'JWT' };
    const now = Math.floor(Date.now() / 1000);
    const fullPayload = {
      ...payload,
      iat: now,
      exp: now + expiresInSeconds,
    };

    const encodedHeader = this.base64UrlEncode(JSON.stringify(header));
    const encodedPayload = this.base64UrlEncode(JSON.stringify(fullPayload));
    const signature = crypto
      .createHmac('sha256', this.jwtSecret)
      .update(`${encodedHeader}.${encodedPayload}`)
      .digest('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    return `${encodedHeader}.${encodedPayload}.${signature}`;
  }

  async startSession(input: CreateImpersonationInput): Promise<{
    session: ImpersonationSession;
    accessToken: string;
    expiresInSeconds: number;
  }> {
    if (!input.reason?.trim()) {
      throw new ImpersonationError(400, 'Reason Required', 'An explicit reason is required to initiate consented impersonation');
    }
    if (!input.consentTicket?.trim()) {
      throw new ImpersonationError(400, 'Consent Proof Required', 'A customer support ticket or consent proof reference is mandatory');
    }

    const now = new Date();
    // Strict 30-minute maximum duration invariant
    const durationSeconds = 30 * 60;
    const expiresAt = new Date(now.getTime() + durationSeconds * 1000).toISOString();

    const session: ImpersonationSession = {
      id: ulid(),
      adminPersonId: input.adminPersonId,
      targetPersonId: input.targetPersonId,
      tenantId: input.tenantId,
      reason: input.reason.trim(),
      consentTicket: input.consentTicket.trim(),
      expiresAt,
      createdAt: now.toISOString(),
    };

    await this.repo.create(session);

    // Generate dual-context impersonation token
    const accessToken = this.signImpersonationJwt(
      {
        sub: input.targetPersonId,
        personId: input.targetPersonId,
        tenantId: input.tenantId,
        impersonatedBy: input.adminPersonId,
        impersonationSessionId: session.id,
      },
      durationSeconds
    );

    return {
      session,
      accessToken,
      expiresInSeconds: durationSeconds,
    };
  }

  async validateSession(sessionId: string): Promise<ImpersonationSession> {
    const session = await this.repo.findById(sessionId);
    if (!session) {
      throw new ImpersonationError(404, 'Session Not Found', `Impersonation session "${sessionId}" does not exist`);
    }

    if (session.revokedAt) {
      throw new ImpersonationError(401, 'Session Revoked', 'This impersonation session has been terminated');
    }

    if (new Date() > new Date(session.expiresAt)) {
      throw new ImpersonationError(401, 'Session Expired', 'The 30-minute impersonation timebox has expired');
    }

    return session;
  }

  async terminateSession(sessionId: string): Promise<void> {
    const session = await this.repo.findById(sessionId);
    if (!session) {
      throw new ImpersonationError(404, 'Session Not Found', `Impersonation session "${sessionId}" not found`);
    }
    await this.repo.revoke(sessionId);
  }
}
