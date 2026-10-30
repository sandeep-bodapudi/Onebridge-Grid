/**
 * Payment gateway port (F17).
 * Decouples domain logic from Razorpay client library.
 */

export interface CreateGatewaySubscriptionParams {
  tenantId: string;
  plan: string;
  interval: 'monthly' | 'annual';
  seats: number;
  customerEmail?: string;
  customerPhone?: string;
}

export interface GatewaySubscriptionResult {
  gatewaySubscriptionId: string;
  checkoutUrl?: string;
  shortUrl?: string;
}

export interface UpdateGatewaySubscriptionResult {
  gatewaySubscriptionId: string;
  seats: number;
}

export interface CreateGatewayOrderParams {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface GatewayOrderResult {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
}

export interface PaymentGateway {
  createSubscription(params: CreateGatewaySubscriptionParams): Promise<GatewaySubscriptionResult>;
  updateSubscriptionSeats(gatewaySubscriptionId: string, seats: number): Promise<UpdateGatewaySubscriptionResult>;
  cancelSubscription(gatewaySubscriptionId: string): Promise<boolean>;
  createOrder?(params: CreateGatewayOrderParams): Promise<GatewayOrderResult>;
  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean;
}
