import { AnalyticsStore } from '../domain/analytics-store.interface.js';

export type RetentionPlan = 'starter' | 'business' | 'enterprise';

export const RETENTION_DAYS: Record<RetentionPlan, number> = {
  starter: 90,
  business: 365,
  enterprise: 730,
};

export class RetentionCleaner {
  constructor(private readonly store: AnalyticsStore) {}

  calculateCutoffDate(plan: RetentionPlan, now: Date = new Date()): Date {
    const days = RETENTION_DAYS[plan] ?? 90;
    const cutoff = new Date(now);
    cutoff.setUTCDate(cutoff.getUTCDate() - days);
    return cutoff;
  }

  async cleanRawEvents(olderThan: Date): Promise<number> {
    return await this.store.purgeRawEventsBefore(olderThan);
  }

  async cleanPlanEvents(plan: RetentionPlan, now: Date = new Date()): Promise<number> {
    const cutoff = this.calculateCutoffDate(plan, now);
    return await this.cleanRawEvents(cutoff);
  }
}
