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

export interface PaymentGateway {
  createSubscription(params: CreateGatewaySubscriptionParams): Promise<GatewaySubscriptionResult>;
  updateSubscriptionSeats(gatewaySubscriptionId: string, seats: number): Promise<UpdateGatewaySubscriptionResult>;
  cancelSubscription(gatewaySubscriptionId: string): Promise<boolean>;
  verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean;
}
