import crypto from 'node:crypto';
import { MongoFeatureFlagRepository } from '../infrastructure/repositories/mongo-feature-flag.repository.js';
import type { FeatureFlag, SetFeatureFlagInput } from '../domain/feature-flag.js';

interface CacheEntry {
  flag: FeatureFlag | null;
  cachedAt: number;
}

export class FeatureFlagService {
  private cache = new Map<string, CacheEntry>();
  private readonly ttlMs = 30 * 1000; // 30-second TTL

  constructor(private readonly repo: MongoFeatureFlagRepository) {}

  public invalidateCache(): void {
    this.cache.clear();
  }

  async getFlag(key: string): Promise<FeatureFlag | null> {
    const cached = this.cache.get(key);
    const now = Date.now();
    if (cached && now - cached.cachedAt < this.ttlMs) {
      return cached.flag;
    }

    const flag = await this.repo.findByKey(key);
    this.cache.set(key, { flag, cachedAt: now });
    return flag;
  }

  async listFlags(): Promise<FeatureFlag[]> {
    return this.repo.findAll();
  }

  async evaluate(flagKey: string, tenantId?: string): Promise<boolean> {
    const flag = await this.getFlag(flagKey);
    if (!flag) return false;
    if (!flag.enabled) return false;

    // Check tenant allowlist if specified
    if (flag.allowedTenants && flag.allowedTenants.length > 0) {
      if (!tenantId || !flag.allowedTenants.includes(tenantId)) {
        return false;
      }
    }

    // Check rollout percentage if specified
    if (flag.rolloutPercentage !== undefined && flag.rolloutPercentage < 100) {
      if (flag.rolloutPercentage <= 0) return false;
      const seed = `${flagKey}:${tenantId || 'global'}`;
      const hash = crypto.createHash('md5').update(seed).digest('hex');
      const score = parseInt(hash.substring(0, 4), 16) % 100;
      return score < flag.rolloutPercentage;
    }

    return true;
  }

  async setFlag(input: SetFeatureFlagInput, updatedBy: string): Promise<FeatureFlag> {
    const now = new Date().toISOString();
    const flag: FeatureFlag = {
      key: input.key.trim(),
      description: input.description.trim(),
      enabled: input.enabled,
      allowedTenants: input.allowedTenants,
      rolloutPercentage: input.rolloutPercentage,
      updatedBy,
      updatedAt: now,
    };

    const saved = await this.repo.upsert(flag);
    this.cache.set(flag.key, { flag: saved, cachedAt: Date.now() });
    return saved;
  }
}
