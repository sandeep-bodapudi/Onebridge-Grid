import { ulid } from 'ulid';
import {
  type Plan,
  PLAN_CONFIGS,
  getPlanPricing,
  getPlanLimits,
  calculateProration,
  type ProrationResult,
  EventBus,
  TenantContext,
} from '@onebridge/shared';
import type { PaymentGateway } from '../domain/payment-gateway.interface.js';
import { MongoSubscriptionRepository } from '../infrastructure/mongo-subscription.repository.js';
import type { SubscriptionDoc } from '../domain/subscription.js';

export interface CreateSubscriptionInput {
  plan: Plan;
  interval: 'monthly' | 'annual';
  seats: number;
  customerEmail?: string;
  customerPhone?: string;
}

export interface UpdateSeatsOptions {
  simulatedDaysRemaining?: number;
  simulatedDaysInCycle?: number;
}

export class SubscriptionService {
  constructor(
    private readonly subRepo: MongoSubscriptionRepository,
    private readonly gateway: PaymentGateway,
    private readonly eventBus: EventBus
  ) {}

  private validateSeatBounds(plan: Plan, seats: number): void {
    const config = PLAN_CONFIGS[plan];
    if (!config) {
      throw new Error(`Invalid plan: ${plan}`);
    }

    const { minSeats, maxSeats } = config.pricing;
    if (seats < minSeats || (maxSeats !== null && seats > maxSeats)) {
      const maxMsg = maxSeats !== null ? ` and ${maxSeats}` : '';
      throw new Error(
        `Seats must be between ${minSeats}${maxMsg} for ${config.name}. Provided: ${seats}`
      );
    }
  }

  async createSubscription(
    tenantId: string,
    input: CreateSubscriptionInput
  ): Promise<SubscriptionDoc> {
    this.validateSeatBounds(input.plan, input.seats);

    const pricing = getPlanPricing(input.plan);
    const unitPricePaise =
      input.interval === 'annual'
        ? pricing.annualMonthlyPaisePerSeat
        : pricing.monthlyPaisePerSeat;

    const gatewayResult = await this.gateway.createSubscription({
      tenantId,
      plan: input.plan,
      interval: input.interval,
      seats: input.seats,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
    });

    const now = new Date();
    const periodDays = input.interval === 'annual' ? 365 : 30;
    const currentPeriodEnd = new Date(now.getTime() + periodDays * 86400000);

    const subDoc: SubscriptionDoc = {
      id: `sub_${ulid()}`,
      tenantId,
      gatewaySubscriptionId: gatewayResult.gatewaySubscriptionId,
      plan: input.plan,
      status: 'created',
      interval: input.interval,
      seats: input.seats,
      pricePerSeatPaise: unitPricePaise,
      currentPeriodStart: now,
      currentPeriodEnd,
      createdAt: now,
      updatedAt: now,
      metadata: {
        checkoutUrl: gatewayResult.checkoutUrl,
        customerEmail: input.customerEmail,
        customerPhone: input.customerPhone,
      },
    };

    await this.subRepo.save(subDoc);
    return subDoc;
  }

  async updateSeats(
    tenantId: string,
    subscriptionId: string,
    newSeats: number,
    options?: UpdateSeatsOptions
  ): Promise<{ subscription: SubscriptionDoc; proration: ProrationResult }> {
    return TenantContext.run(tenantId, async () => {
      const sub = await this.subRepo.findById(subscriptionId);
      if (!sub || sub.tenantId !== tenantId) {
        throw new Error(`Subscription not found: ${subscriptionId}`);
      }

    this.validateSeatBounds(sub.plan, newSeats);

    const now = new Date();
    const totalCycleDays =
      options?.simulatedDaysInCycle ??
      Math.max(
        1,
        Math.round((sub.currentPeriodEnd.getTime() - sub.currentPeriodStart.getTime()) / 86400000)
      );
    const remainingDays =
      options?.simulatedDaysRemaining ??
      Math.max(0, Math.round((sub.currentPeriodEnd.getTime() - now.getTime()) / 86400000));

    const proration = calculateProration({
      currentSeats: sub.seats,
      newSeats,
      pricePerSeatPaise: sub.pricePerSeatPaise,
      daysRemaining: remainingDays,
      daysInCycle: totalCycleDays,
    });

    const metadata = { ...(sub.metadata || {}) };
    if (newSeats < sub.seats) {
      // Downgrade: never delete data; over-limit seats become read-only
      metadata.overLimitReadOnlySeats = (metadata.overLimitReadOnlySeats || 0) + (sub.seats - newSeats);
    } else {
      metadata.overLimitReadOnlySeats = Math.max(0, (metadata.overLimitReadOnlySeats || 0) - (newSeats - sub.seats));
    }

    if (sub.gatewaySubscriptionId) {
      await this.gateway.updateSubscriptionSeats(sub.gatewaySubscriptionId, newSeats);
    }

    const updated = await this.subRepo.updateSeats(
      sub.id,
      newSeats,
      sub.pricePerSeatPaise,
      metadata
    );

    if (!updated) {
      throw new Error(`Failed to update subscription ${subscriptionId}`);
    }

    // Publish domain events
    await this.eventBus.publish({
      type: 'plan_limits.changed',
      tenantId: sub.tenantId,
      plan: sub.plan,
      limits: getPlanLimits(sub.plan),
      seats: newSeats,
      effectiveAt: new Date().toISOString(),
    });

    await this.eventBus.publish({
      type: 'subscription.status_changed',
      tenantId: sub.tenantId,
      subscriptionId: sub.id,
      plan: sub.plan,
      status: sub.status,
      previousStatus: sub.status,
      seats: newSeats,
      occurredAt: new Date().toISOString(),
    });

      return { subscription: updated, proration };
    });
  }

  async getCurrentSubscription(tenantId: string): Promise<SubscriptionDoc | null> {
    return this.subRepo.findByTenantId(tenantId);
  }
}
