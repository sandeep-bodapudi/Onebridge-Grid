import crypto from 'node:crypto';
import { assertNotFakeInProduction } from '@onebridge/shared';
import type {
  PaymentGateway,
  CreateGatewaySubscriptionParams,
  GatewaySubscriptionResult,
  UpdateGatewaySubscriptionResult,
} from '../domain/payment-gateway.interface.js';

export interface FakeSubscriptionRecord {
  gatewaySubscriptionId: string;
  tenantId: string;
  plan: string;
  interval: 'monthly' | 'annual';
  seats: number;
  status: 'created' | 'authenticated' | 'active' | 'cancelled';
  createdAt: Date;
}

export class FakePaymentGateway implements PaymentGateway {
  public createdSubscriptions: FakeSubscriptionRecord[] = [];
  public cancelledSubscriptionIds: string[] = [];
  private idCounter = 1;

  constructor() {
    assertNotFakeInProduction('PaymentGateway', this, process.env.NODE_ENV ?? 'development');
  }

  async createSubscription(params: CreateGatewaySubscriptionParams): Promise<GatewaySubscriptionResult> {
    const id = `sub_fake_${Date.now()}_${this.idCounter++}`;
    const record: FakeSubscriptionRecord = {
      gatewaySubscriptionId: id,
      tenantId: params.tenantId,
      plan: params.plan,
      interval: params.interval,
      seats: params.seats,
      status: 'created',
      createdAt: new Date(),
    };
    this.createdSubscriptions.push(record);

    return {
      gatewaySubscriptionId: id,
      checkoutUrl: `https://checkout.razorpay.com/v1/checkout.html?sub_id=${id}`,
      shortUrl: `https://rzp.io/i/${id}`,
    };
  }

  async updateSubscriptionSeats(gatewaySubscriptionId: string, seats: number): Promise<UpdateGatewaySubscriptionResult> {
    const sub = this.createdSubscriptions.find((s) => s.gatewaySubscriptionId === gatewaySubscriptionId);
    if (sub) {
      sub.seats = seats;
    }
    return {
      gatewaySubscriptionId,
      seats,
    };
  }

  async cancelSubscription(gatewaySubscriptionId: string): Promise<boolean> {
    this.cancelledSubscriptionIds.push(gatewaySubscriptionId);
    const sub = this.createdSubscriptions.find((s) => s.gatewaySubscriptionId === gatewaySubscriptionId);
    if (sub) {
      sub.status = 'cancelled';
    }
    return true;
  }

  async createOrder(params: {
    amount: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }) {
    const id = `order_fake_${Date.now()}_${this.idCounter++}`;
    return {
      id,
      amount: params.amount,
      currency: params.currency || 'INR',
      receipt: params.receipt,
      status: 'created',
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
    if (!signature || !secret) {
      return false;
    }
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}
