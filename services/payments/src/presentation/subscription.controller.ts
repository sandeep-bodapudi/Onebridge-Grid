import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  Inject,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PLANS, PLAN_CONFIGS, type Plan, RequestAuthenticator, requireMember } from '@onebridge/shared';
import { SubscriptionService } from '../application/subscription.service.js';
import type { SubscriptionDoc } from '../domain/subscription.js';

@Controller()
export class SubscriptionController {
  constructor(
    private readonly subscriptionService: SubscriptionService,
    @Inject(RequestAuthenticator) private readonly authenticator: RequestAuthenticator
  ) {}

  /** Billing is for the company's owner or admin. Returns the company they were checked against. */
  private async company(headers: Record<string, string | undefined>): Promise<string> {
    return (await requireMember(this.authenticator, headers, headers['x-tenant-id'], ['owner', 'admin'])).tenantId;
  }

  @Get('plans')
  getPlans() {
    return PLANS.map((planKey) => {
      const config = PLAN_CONFIGS[planKey];
      return {
        id: config.plan,
        name: config.name,
        description: config.description,
        priceMonthlyPaise: config.pricing.monthlyPaisePerSeat,
        priceAnnualPaise: config.pricing.annualMonthlyPaisePerSeat,
        minSeats: config.pricing.minSeats,
        maxSeats: config.pricing.maxSeats,
        limits: {
          seats: config.limits.seats,
          branches: config.limits.branches,
          catalogue_items: config.limits.catalogue_items,
          analytics_retention_days: config.limits.analytics_retention_days,
          posts_per_month: config.limits.posts_per_month,
          inbox_users: config.limits.inbox_users,
          call_requests_per_month: config.limits.call_requests_per_month,
          requirement_responses_per_month: config.limits.requirement_responses_per_month,
          relationships: config.limits.relationships,
          mandatory_mfa: config.limits.mfa_enforced,
        },
      };
    });
  }

  @Get('subscriptions/current')
  async getCurrentSubscription(@Headers() headers: Record<string, string | undefined>) {
    const tenantId = await this.company(headers);
    const sub = await this.subscriptionService.getCurrentSubscription(tenantId);
    if (!sub) {
      throw new NotFoundException(`No active subscription found for tenant ${tenantId}`);
    }
    return this.mapToResponse(sub);
  }

  @Post('subscriptions')
  @HttpCode(HttpStatus.CREATED)
  async createSubscription(
    @Headers() headers: Record<string, string | undefined>,
    @Body()
    body: {
      plan: Plan;
      seats: number;
      billingInterval: 'monthly' | 'annual';
      paymentMethod?: string;
      customerEmail?: string;
      customerPhone?: string;
    }
  ) {
    const tenantId = await this.company(headers);
    const sub = await this.subscriptionService.createSubscription(tenantId, {
      plan: body.plan,
      interval: body.billingInterval,
      seats: body.seats,
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
    });
    return this.mapToResponse(sub);
  }

  @Patch('subscriptions/:id')
  async updateSubscription(
    @Headers() headers: Record<string, string | undefined>,
    @Param('id') id: string,
    @Body() body: { seats?: number; billingInterval?: 'monthly' | 'annual' }
  ) {
    const tenantId = await this.company(headers);
    if (typeof body.seats !== 'number') {
      throw new BadRequestException('Field "seats" is required for seat adjustment');
    }
    const { subscription, proration } = await this.subscriptionService.updateSeats(
      tenantId,
      id,
      body.seats
    );
    return {
      ...this.mapToResponse(subscription),
      proration,
    };
  }

  private mapToResponse(sub: SubscriptionDoc) {
    return {
      id: sub.id,
      tenantId: sub.tenantId,
      plan: sub.plan,
      status: sub.status,
      seats: sub.seats,
      billingInterval: sub.interval,
      currentPeriodStart: sub.currentPeriodStart.toISOString(),
      currentPeriodEnd: sub.currentPeriodEnd.toISOString(),
      cancelAtPeriodEnd: !!sub.cancelledAt,
      razorpaySubscriptionId: sub.gatewaySubscriptionId,
      gracePeriodEndsAt: sub.gracePeriodEndsAt?.toISOString(),
      createdAt: sub.createdAt.toISOString(),
      updatedAt: sub.updatedAt.toISOString(),
      metadata: sub.metadata,
    };
  }
}
