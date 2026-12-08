import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { ImpersonationSession, SupportRequest } from '../../domain/impersonation.js';

export class MongoImpersonationRepository {
  private repo: GlobalRepository<ImpersonationSession>;
  private requests: GlobalRepository<SupportRequest>;

  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    this.repo = new GlobalRepository<ImpersonationSession>(
      dbOrHandle as MongoConnectionHandle,
      'impersonation_sessions'
    );
    this.requests = new GlobalRepository<SupportRequest>(dbOrHandle as MongoConnectionHandle, 'support_requests');
  }

  async createRequest(request: SupportRequest): Promise<void> {
    await this.requests.insertOne({ ...request });
  }

  findRequest(id: string): Promise<SupportRequest | null> {
    return this.requests.findOne({ id }, { projection: { _id: 0 } });
  }

  listRequests(tenantId?: string): Promise<SupportRequest[]> {
    return this.requests.find(tenantId ? { tenantId } : {}, { projection: { _id: 0 }, sort: { createdAt: -1 }, limit: 50 });
  }

  /** Changes a request only while it is still in `from`, so two clicks cannot both win. */
  async moveRequest(id: string, from: SupportRequest['status'], change: Partial<SupportRequest>): Promise<boolean> {
    const result = await this.requests.updateOne({ id, status: from }, { $set: change });
    return result.modifiedCount === 1;
  }

  async ensureIndexes(): Promise<void> {
    await this.requests.createIndex({ id: 1 }, { unique: true });
    await this.requests.createIndex({ tenantId: 1, createdAt: -1 });
    await this.repo.createIndex({ id: 1 }, { unique: true });
    await this.repo.createIndex({ adminPersonId: 1 });
    await this.repo.createIndex({ expiresAt: 1 });
  }

  async create(session: ImpersonationSession): Promise<ImpersonationSession> {
    await this.repo.insertOne(session);
    return session;
  }

  async findById(id: string): Promise<ImpersonationSession | null> {
    return this.repo.findOne({ id });
  }

  async findActiveByAdmin(adminPersonId: string): Promise<ImpersonationSession | null> {
    const now = new Date().toISOString();
    return this.repo.findOne({
      adminPersonId,
      expiresAt: { $gt: now },
      revokedAt: { $exists: false },
    } as unknown as Parameters<typeof this.repo.findOne>[0]);
  }

  async revoke(id: string): Promise<void> {
    const now = new Date().toISOString();
    await this.repo.updateOne({ id }, { $set: { revokedAt: now } } as unknown as Parameters<typeof this.repo.updateOne>[1]);
  }
}
