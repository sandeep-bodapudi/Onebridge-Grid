import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'node:crypto';
import { FakePaymentGateway } from '../src/infrastructure/fake-payment-gateway.js';
import { RazorpayPaymentGateway } from '../src/infrastructure/razorpay-payment-gateway.js';

describe('PaymentGateway Abstraction (F17)', () => {
  describe('FakePaymentGateway', () => {
    let gateway: FakePaymentGateway;

    beforeEach(() => {
      gateway = new FakePaymentGateway();
    });

    it('creates a subscription deterministically with sub_ prefix', async () => {
      const res = await gateway.createSubscription({
        tenantId: 'tenant_123',
        plan: 'starter',
        interval: 'monthly',
        seats: 5,
        customerEmail: 'admin@acme.com',
      });

      expect(res.gatewaySubscriptionId).toMatch(/^sub_fake_/);
      expect(res.checkoutUrl).toBeDefined();
      expect(gateway.createdSubscriptions).toHaveLength(1);
      expect(gateway.createdSubscriptions[0].seats).toBe(5);
    });

    it('updates seats on existing subscription', async () => {
      const created = await gateway.createSubscription({
        tenantId: 'tenant_123',
        plan: 'starter',
        interval: 'monthly',
        seats: 5,
      });

      const updated = await gateway.updateSubscriptionSeats(created.gatewaySubscriptionId, 12);
      expect(updated.seats).toBe(12);
      expect(updated.gatewaySubscriptionId).toBe(created.gatewaySubscriptionId);
    });

    it('cancels an existing subscription', async () => {
      const created = await gateway.createSubscription({
        tenantId: 'tenant_123',
        plan: 'starter',
        interval: 'monthly',
        seats: 5,
      });

      const cancelled = await gateway.cancelSubscription(created.gatewaySubscriptionId);
      expect(cancelled).toBe(true);
      expect(gateway.cancelledSubscriptionIds).toContain(created.gatewaySubscriptionId);
    });

    it('verifies valid HMAC-SHA256 webhook signatures', () => {
      const secret = 'webhook_secret_xyz';
      const payload = JSON.stringify({ event: 'subscription.charged', payload: { id: 'sub_123' } });
      const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      expect(gateway.verifyWebhookSignature(payload, signature, secret)).toBe(true);
      expect(gateway.verifyWebhookSignature(payload, 'invalid_sig', secret)).toBe(false);
    });

    it('throws when simulated in production environment', () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = 'production';
        expect(() => new FakePaymentGateway()).toThrow(/not allowed in production/);
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  describe('RazorpayPaymentGateway Signature Verification', () => {
    it('verifies webhook HMAC-SHA256 signature against secret', () => {
      const gateway = new RazorpayPaymentGateway({
        keyId: 'rzp_test_123',
        keySecret: 'rzp_secret_456',
        webhookSecret: 'whsec_789',
      });

      const body = '{"event":"subscription.authenticated"}';
      const validSig = crypto.createHmac('sha256', 'whsec_789').update(body).digest('hex');

      expect(gateway.verifyWebhookSignature(body, validSig, 'whsec_789')).toBe(true);
      expect(gateway.verifyWebhookSignature(body, 'tampered_signature', 'whsec_789')).toBe(false);
    });
  });
});
