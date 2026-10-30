import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('API Contracts Validation', () => {
  it('should verify openapi.yaml exists and is valid', () => {
    const openapiPath = path.resolve(__dirname, '../openapi.yaml');
    expect(fs.existsSync(openapiPath)).toBe(true);
    const content = fs.readFileSync(openapiPath, 'utf-8');
    expect(content).toContain('openapi: 3.');
  });

  it('should verify billing endpoints and schemas in openapi.yaml', () => {
    const openapiPath = path.resolve(__dirname, '../openapi.yaml');
    const content = fs.readFileSync(openapiPath, 'utf-8');
    expect(content).toContain('/plans:');
    expect(content).toContain('/subscriptions:');
    expect(content).toContain('/webhooks/razorpay:');
    expect(content).toContain('/invoices:');
    expect(content).toContain('PlanDetails:');
    expect(content).toContain('SubscriptionResponse:');
    expect(content).toContain('InvoiceResponse:');
  });

  it('should verify billing events in events.yaml', () => {
    const eventsPath = path.resolve(__dirname, '../events.yaml');
    const content = fs.readFileSync(eventsPath, 'utf-8');
    expect(content).toContain('plan_limits.changed');
    expect(content).toContain('subscription.status_changed');
    expect(content).toContain('invoice.issued');
  });
});
