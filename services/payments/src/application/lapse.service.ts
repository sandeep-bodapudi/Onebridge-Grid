import { EventBus, TenantContext } from '@onebridge/shared';
import { MongoSubscriptionRepository } from '../infrastructure/mongo-subscription.repository.js';
import type { SubscriptionDoc, SubscriptionStatus } from '../domain/subscription.js';

export class LapseService {
  constructor(
    private readonly subRepo: MongoSubscriptionRepository,
    private readonly eventBus: EventBus
  ) {}

  async evaluateLapse(tenantId: string, now: Date = new Date()): Promise<SubscriptionDoc> {
    return TenantContext.run(tenantId, async () => {
      const sub = await this.subRepo.findByTenantId(tenantId);
      if (!sub) {
        throw new Error(`Subscription not found for tenant ${tenantId}`);
      }

      // If active or cancelled or created, no lapse calculation needed
      if (sub.status === 'active' || sub.status === 'created' || sub.status === 'cancelled') {
        return sub;
      }

      const failureDate = sub.metadata?.paymentFailedAt
        ? new Date(sub.metadata.paymentFailedAt as any)
        : sub.currentPeriodEnd;

      const elapsedMs = Math.max(0, now.getTime() - failureDate.getTime());
      const elapsedDays = Math.floor(elapsedMs / 86400000);

      let newStatus: SubscriptionStatus = sub.status;
      let dunningLevel = (sub.metadata?.dunningLevel as number) || 0;

      if (elapsedDays < 7) {
        // 7-day grace period
        newStatus = 'grace_period';
        if (elapsedDays >= 6) {
          dunningLevel = 3; // D+7
        } else if (elapsedDays >= 2) {
          dunningLevel = 2; // D+3
        } else {
          dunningLevel = 1; // D+1
        }
      } else if (elapsedDays <= 30) {
        // Grace period ended, cards still live for visitors, admin renewal banner active
        newStatus = 'lapsed_grace_ended';
        dunningLevel = 3;
      } else {
        // Day 31+: Full degradation, cards resolve to basic company profile
        newStatus = 'lapsed_redirect';
        dunningLevel = 3;
      }

      const previousStatus = sub.status;
      sub.status = newStatus;
      sub.metadata = {
        ...(sub.metadata || {}),
        dunningLevel,
        lastEvaluatedAt: now,
      };
      sub.updatedAt = now;

      await this.subRepo.save(sub);

      if (previousStatus !== newStatus) {
        await this.eventBus.publish({
          type: 'subscription.status_changed',
          tenantId: sub.tenantId,
          subscriptionId: sub.id,
          plan: sub.plan,
          status: newStatus,
          previousStatus,
          seats: sub.seats,
          gracePeriodEndsAt: sub.gracePeriodEndsAt?.toISOString(),
          occurredAt: now.toISOString(),
        });
      }

      return sub;
    });
  }

  async restoreSubscription(tenantId: string): Promise<SubscriptionDoc> {
    return TenantContext.run(tenantId, async () => {
      const sub = await this.subRepo.findByTenantId(tenantId);
      if (!sub) {
        throw new Error(`Subscription not found for tenant ${tenantId}`);
      }

      const previousStatus = sub.status;
      sub.status = 'active';
      const meta = { ...(sub.metadata || {}) };
      meta.dunningLevel = 0;
      delete meta.paymentFailedAt;
      sub.metadata = meta;
      sub.updatedAt = new Date();

      await this.subRepo.save(sub);

      await this.eventBus.publish({
        type: 'subscription.status_changed',
        tenantId: sub.tenantId,
        subscriptionId: sub.id,
        plan: sub.plan,
        status: 'active',
        previousStatus,
        seats: sub.seats,
        occurredAt: new Date().toISOString(),
      });

      return sub;
    });
  }
}
