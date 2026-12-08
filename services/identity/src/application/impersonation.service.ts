import crypto from 'node:crypto';
import { ulid } from 'ulid';
import type { PublishableEventBus } from '@onebridge/shared';
import { MongoImpersonationRepository } from '../infrastructure/repositories/mongo-impersonation.repository.js';
import type { ImpersonationSession, SupportRequest } from '../domain/impersonation.js';

const SESSION_SECONDS = 30 * 60;
const CONSENT_HOURS = 24;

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

export interface SupportRequestView extends SupportRequest {
  session?: { id: string; expiresAt: string; endedAt?: string; active: boolean };
}

const isLive = (s: ImpersonationSession) => !s.revokedAt && new Date(s.expiresAt) > new Date();

export class ImpersonationService {
  constructor(
    private readonly repo: MongoImpersonationRepository,
    private readonly jwtSecret: string,
    private readonly eventBus?: PublishableEventBus
  ) {}

  async requestAccess(staffId: string, input: { tenantId?: string; reason?: string }): Promise<SupportRequest> {
    const tenantId = input.tenantId?.trim();
    const reason = input.reason?.trim();
    if (!tenantId || !reason) {
      throw new ImpersonationError(400, 'Details Required', 'Give the company and the reason you need to see its account');
    }
    const request: SupportRequest = {
      id: ulid(),
      tenantId,
      reason,
      requestedBy: staffId,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    await this.repo.createRequest(request);
    return request;
  }

  async listRequests(tenantId?: string): Promise<SupportRequestView[]> {
    const requests = await this.repo.listRequests(tenantId);
    return Promise.all(
      requests.map(async (request) => {
        const session = request.sessionId ? await this.repo.findById(request.sessionId) : null;
        if (!session) return request;
        return { ...request, session: { id: session.id, expiresAt: session.expiresAt, endedAt: session.revokedAt, active: isLive(session) } };
      })
    );
  }

  async approve(tenantId: string, requestId: string, personId: string): Promise<void> {
    await this.ownRequest(tenantId, requestId);
    const moved = await this.repo.moveRequest(requestId, 'pending', {
      status: 'approved',
      approvedBy: personId,
      approvedAt: new Date().toISOString(),
    });
    if (!moved) throw new ImpersonationError(409, 'Already Answered', 'This request has already been answered');
  }

  /** The company says no, takes its approval back, or ends a session that is running. */
  async withdraw(tenantId: string, requestId: string, personId: string): Promise<void> {
    const request = await this.ownRequest(tenantId, requestId);
    if (request.sessionId) return this.terminateSession(request.sessionId, personId);
    if (!(await this.repo.moveRequest(requestId, request.status, { status: 'declined' }))) {
      throw new ImpersonationError(409, 'Already Answered', 'This request changed. Reload and try again');
    }
  }

  async startSession(staffId: string, input: { consentTicket?: string }): Promise<{
    session: ImpersonationSession;
    accessToken: string;
    expiresInSeconds: number;
  }> {
    if (!input.consentTicket?.trim()) {
      throw new ImpersonationError(400, 'Consent Reference Required', 'Name the approved support request');
    }
    const request = await this.repo.findRequest(input.consentTicket.trim());
    const fresh = request?.approvedAt && Date.now() - Date.parse(request.approvedAt) < CONSENT_HOURS * 3600_000;
    if (!request || request.status !== 'approved' || !request.approvedBy || !fresh) {
      throw new ImpersonationError(403, 'Consent Required', 'The company has not approved this request, or the approval is no longer valid');
    }

    const now = new Date();
    const session: ImpersonationSession = {
      id: ulid(),
      adminPersonId: staffId,
      targetPersonId: request.approvedBy,
      tenantId: request.tenantId,
      reason: request.reason,
      consentTicket: request.id,
      expiresAt: new Date(now.getTime() + SESSION_SECONDS * 1000).toISOString(),
      createdAt: now.toISOString(),
    };
    // One approval, one session.
    if (!(await this.repo.moveRequest(request.id, 'approved', { status: 'used', sessionId: session.id }))) {
      throw new ImpersonationError(409, 'Already Started', 'A session was already started for this approval');
    }
    await this.repo.create(session);
    await this.record('support.access_started', session, staffId);

    const accessToken = this.signToken({
      sub: session.targetPersonId,
      sessionId: `support-${session.id}`,
      tenantId: session.tenantId,
      type: 'access',
      impersonatedBy: staffId,
      impersonationSessionId: session.id,
      iat: Math.floor(now.getTime() / 1000),
      exp: Math.floor(Date.parse(session.expiresAt) / 1000),
    });
    return { session, accessToken, expiresInSeconds: SESSION_SECONDS };
  }

  async validateSession(sessionId: string): Promise<ImpersonationSession> {
    const session = await this.repo.findById(sessionId);
    if (!session) {
      throw new ImpersonationError(404, 'Session Not Found', `Support session "${sessionId}" does not exist`);
    }
    if (session.revokedAt) {
      throw new ImpersonationError(401, 'Session Revoked', 'This support session has been ended');
    }
    if (new Date() > new Date(session.expiresAt)) {
      throw new ImpersonationError(401, 'Session Expired', 'The 30-minute support session has expired');
    }
    return session;
  }

  async isActive(sessionId: string): Promise<boolean> {
    const session = await this.repo.findById(sessionId);
    return !!session && isLive(session);
  }

  async terminateSession(sessionId: string, endedBy: string): Promise<void> {
    const session = await this.repo.findById(sessionId);
    if (!session) {
      throw new ImpersonationError(404, 'Session Not Found', `Support session "${sessionId}" not found`);
    }
    if (session.revokedAt) return;
    await this.repo.revoke(sessionId);
    await this.record('support.access_ended', session, endedBy);
  }

  private async ownRequest(tenantId: string, requestId: string): Promise<SupportRequest> {
    const request = await this.repo.findRequest(requestId);
    if (!request || request.tenantId !== tenantId) {
      throw new ImpersonationError(404, 'Not Found', 'No such support request for this company');
    }
    return request;
  }

  /** The organization service writes these into the company's audit log. IDs only, no personal data. */
  private async record(type: string, session: ImpersonationSession, actorId: string): Promise<void> {
    await this.eventBus?.publish({
      eventId: ulid(),
      type,
      version: '1.0.0',
      tenantId: session.tenantId,
      occurredAt: new Date().toISOString(),
      correlationId: session.id,
      payload: { sessionId: session.id, actorId, viewedPersonId: session.targetPersonId, expiresAt: session.expiresAt },
    });
  }

  private signToken(payload: Record<string, unknown>): string {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}`;
    return `${body}.${crypto.createHmac('sha256', this.jwtSecret).update(body).digest('base64url')}`;
  }
}
