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

  it('should verify NFC, print proofs, chip lifecycle, and KYB schemas in openapi.yaml', () => {
    const openapiPath = path.resolve(__dirname, '../openapi.yaml');
    const content = fs.readFileSync(openapiPath, 'utf-8');
    expect(content).toContain('/nfc/proofs:');
    expect(content).toContain('/nfc/orders:');
    expect(content).toContain('/nfc/catalogue:');
    expect(content).toContain('/nfc/chips/{uid}/activate:');
    expect(content).toContain('/ops/kyb:');
    expect(content).toContain('NfcProofResponse:');
    expect(content).toContain('NfcOrderResponse:');
    expect(content).toContain('NfcChipResponse:');
    expect(content).toContain('KybQueueItem:');
  });

  it('should verify M5 NFC and KYB domain events in events.yaml', () => {
    const eventsPath = path.resolve(__dirname, '../events.yaml');
    const content = fs.readFileSync(eventsPath, 'utf-8');
    expect(content).toContain('nfc.proof_approved');
    expect(content).toContain('nfc.order_status_changed');
    expect(content).toContain('nfc.chip_activated');
    expect(content).toContain('nfc.chip_disabled');
    expect(content).toContain('kyb.status_changed');
  });

  it('should verify M6 notification schemas, endpoints, and events', () => {
    const openapiPath = path.resolve(__dirname, '../openapi.yaml');
    const openapiContent = fs.readFileSync(openapiPath, 'utf-8');
    expect(openapiContent).toContain('/ops/notifications/delivery-logs:');
    expect(openapiContent).toContain('NotificationDeliveryLog:');
    expect(openapiContent).toContain('PaginatedDeliveryLogs:');

    const eventsPath = path.resolve(__dirname, '../events.yaml');
    const eventsContent = fs.readFileSync(eventsPath, 'utf-8');
    expect(eventsContent).toContain('notification.delivered');
    expect(eventsContent).toContain('notification.failed');
    expect(eventsContent).toContain('card.saved_milestone');
    expect(eventsContent).toContain('lead.untouched_24h');
  });
});

