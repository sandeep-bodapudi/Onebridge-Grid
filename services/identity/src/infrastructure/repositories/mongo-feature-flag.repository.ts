import { GlobalRepository, MongoConnectionHandle } from '@onebridge/shared';
import type { FeatureFlag } from '../../domain/feature-flag.js';

export class MongoFeatureFlagRepository {
  private repo: GlobalRepository<FeatureFlag>;

  constructor(dbOrHandle: MongoConnectionHandle | unknown) {
    this.repo = new GlobalRepository<FeatureFlag>(
      dbOrHandle as MongoConnectionHandle,
      'feature_flags'
    );
  }

  async ensureIndexes(): Promise<void> {
    await this.repo.createIndex({ key: 1 }, { unique: true });
  }

  async findAll(): Promise<FeatureFlag[]> {
    return this.repo.find({});
  }

  async findByKey(key: string): Promise<FeatureFlag | null> {
    return this.repo.findOne({ key });
  }

  async upsert(flag: FeatureFlag): Promise<FeatureFlag> {
    await this.repo.replaceOne({ key: flag.key }, flag, { upsert: true });
    return flag;
  }
}
