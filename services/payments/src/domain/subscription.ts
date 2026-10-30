import type { Plan } from '@onebridge/shared';

export type SubscriptionStatus =
  | 'created'
  | 'authenticated'
  | 'active'
  | 'past_due'
  | 'grace_period'
  | 'lapsed_grace_ended'
  | 'lapsed_redirect'
  | 'halted'
  | 'cancelled';

export interface SubscriptionDoc {
  id: string;
  tenantId: string;
  gatewaySubscriptionId?: string;
  plan: Plan;
  status: SubscriptionStatus;
  interval: 'monthly' | 'annual';
  seats: number;
  pricePerSeatPaise: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  gracePeriodEndsAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  metadata?: {
    overLimitReadOnlySeats?: number;
    checkoutUrl?: string;
    customerEmail?: string;
    customerPhone?: string;
    dunningLevel?: number;
    lastDunningNoticeAt?: Date;
    [key: string]: unknown;
  };
}

export interface PaymentTransactionDoc {
  id: string;
  tenantId: string;
  gatewayPaymentId?: string;
  gatewaySubscriptionId?: string;
  gatewayOrderId?: string;
  eventId?: string;
  eventType?: string;
  amountPaise: number;
  status: 'captured' | 'failed' | 'refunded';
  rawPayload?: Record<string, unknown>;
  createdAt: Date;
  processedAt?: Date;
}
