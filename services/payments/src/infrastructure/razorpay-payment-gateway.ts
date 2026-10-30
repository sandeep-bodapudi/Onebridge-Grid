import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import type {
  PaymentGateway,
  CreateGatewaySubscriptionParams,
  GatewaySubscriptionResult,
  UpdateGatewaySubscriptionResult,
} from '../domain/payment-gateway.interface.js';

export interface RazorpayGatewayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
}

interface RazorpaySubscriptionClient {
  subscriptions: {
    create(params: Record<string, unknown>): Promise<{ id: string; short_url?: string }>;
    update(id: string, params: Record<string, unknown>): Promise<{ id: string; quantity?: number }>;
    cancel(id: string, cancelAtCycleEnd?: boolean): Promise<unknown>;
  };
}

export class RazorpayPaymentGateway implements PaymentGateway {
  private client: Razorpay;
  private webhookSecret: string;

  constructor(config: RazorpayGatewayConfig) {
    this.client = new Razorpay({
      key_id: config.keyId,
      key_secret: config.keySecret,
    });
    this.webhookSecret = config.webhookSecret;
  }

  private get subClient(): RazorpaySubscriptionClient {
    return this.client as unknown as RazorpaySubscriptionClient;
  }

  async createSubscription(params: CreateGatewaySubscriptionParams): Promise<GatewaySubscriptionResult> {
    // In Razorpay subscriptions, plan_id maps to created Razorpay plan
    // Here we invoke client.subscriptions.create
    const res = await this.subClient.subscriptions.create({
      plan_id: params.plan,
      total_count: params.interval === 'annual' ? 10 : 120, // max recurring billing cycles
      quantity: params.seats,
      customer_notify: 1,
      notes: {
        tenantId: params.tenantId,
        interval: params.interval,
      },
    });

    return {
      gatewaySubscriptionId: res.id,
      shortUrl: res.short_url,
    };
  }

  async updateSubscriptionSeats(gatewaySubscriptionId: string, seats: number): Promise<UpdateGatewaySubscriptionResult> {
    const res = await this.subClient.subscriptions.update(gatewaySubscriptionId, {
      quantity: seats,
    });
    return {
      gatewaySubscriptionId: res.id,
      seats: res.quantity ?? seats,
    };
  }

  async cancelSubscription(gatewaySubscriptionId: string): Promise<boolean> {
    await this.subClient.subscriptions.cancel(gatewaySubscriptionId, false);
    return true;
  }

  verifyWebhookSignature(rawBody: string, signature: string, secret?: string): boolean {
    const sec = secret || this.webhookSecret;
    if (!signature || !sec) {
      return false;
    }
    const expected = crypto.createHmac('sha256', sec).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}
