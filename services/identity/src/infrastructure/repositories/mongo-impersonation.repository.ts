import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { ImpersonationSession } from '../../domain/impersonation.js';

export class MongoImpersonationRepository {
  private repo: GlobalRepository<ImpersonationSession>;

  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    this.repo = new GlobalRepository<ImpersonationSession>(
      dbOrHandle as MongoConnectionHandle,
      'impersonation_sessions'
    );
  }

  async ensureIndexes(): Promise<void> {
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
