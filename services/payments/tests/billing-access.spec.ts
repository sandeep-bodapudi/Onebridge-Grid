import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { RequestAuthenticator, Plan } from '@onebridge/shared';
import type { SubscriptionService } from '../src/application/subscription.service.js';
import type { InvoiceService } from '../src/application/invoice.service.js';
import type { NfcOrderService } from '../src/application/nfc-order.service.js';
import { SubscriptionController } from '../src/presentation/subscription.controller.js';
import { InvoiceController } from '../src/presentation/invoice.controller.js';
import { NfcOrderController } from '../src/presentation/nfc-order.controller.js';

const SECRET = 'unit-test-jwt-secret-at-least-32-characters';
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
function signIn(personId: string, companyId: string): Record<string, string> {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: personId, sessionId: 's', type: 'access', exp: Math.floor(Date.now() / 1000) + 900 })}`;
  const token = `${body}.${crypto.createHmac('sha256', SECRET).update(body).digest('base64url')}`;
  return { authorization: `Bearer ${token}`, 'x-tenant-id': companyId };
}

// Company A has an owner and an employee. Nobody here belongs to company B.
const roles: Record<string, 'owner' | 'employee'> = { 'owner_a:company_a': 'owner', 'worker_a:company_a': 'employee' };
const authenticator = new RequestAuthenticator({
  jwtSecret: SECRET,
  roleLookup: { getRole: async (person, company) => (roles[`${person}:${company}`] ? { role: roles[`${person}:${company}`] } : null) },
  trustTestHeaders: false,
});

/** A service that only records which company it was asked about. */
const asked: unknown[] = [];
const service = new Proxy({}, { get: () => async (companyId: unknown) => { asked.push(companyId); return {}; } });
const stub = <T>() => service as unknown as T;
const subscriptions = new SubscriptionController(stub<SubscriptionService>(), authenticator);
const invoices = new InvoiceController(stub<InvoiceService>(), authenticator);
const orders = new NfcOrderController(stub<NfcOrderService>(), authenticator);

type Headers = Record<string, string>;
const routes: [string, (headers: Headers) => Promise<unknown>][] = [
  ['view plan', (h) => subscriptions.getCurrentSubscription(h)],
  ['start a plan', (h) => subscriptions.createSubscription(h, { plan: 'business' as Plan, seats: 5, billingInterval: 'monthly' })],
  ['change seats', (h) => subscriptions.updateSubscription(h, 'sub_1', { seats: 9 })],
  ['list invoices', (h) => invoices.listInvoices(h)],
  ['view invoice', (h) => invoices.getInvoice(h, 'inv_1')],
  ['invoice PDF', (h) => invoices.getInvoicePdf(h, 'inv_1', {} as unknown as Parameters<InvoiceController['getInvoicePdf']>[2])],
  ['order cards', (h) => orders.createOrder(h, {} as unknown as Parameters<NfcOrderController['createOrder']>[1])],
  ['list orders', (h) => orders.listOrders(h)],
  ['view order', (h) => orders.getOrder(h, 'order_1')],
  ['approve order proofs', (h) => orders.approveOrderProofs(h, 'order_1')],
  ['pay for order', (h) => orders.checkoutOrder(h, 'order_1')],
];

describe.each(routes)('%s', (_name, call) => {
  it('is for the owner or admin of that company only', async () => {
    asked.length = 0;
    const forged = { 'x-tenant-id': 'company_a', 'x-user-id': 'owner_a', 'x-user-role': 'owner' };
    await expect(call(forged)).rejects.toMatchObject({ status: 401 });
    await expect(call(signIn('worker_a', 'company_a'))).rejects.toMatchObject({ status: 403 });
    await expect(call(signIn('owner_a', 'company_b'))).rejects.toMatchObject({ status: 403 });
    expect(asked).toEqual([]);

    await call(signIn('owner_a', 'company_a')).catch(() => undefined); // the stub has no real data
    expect([...new Set(asked)]).toEqual(['company_a']);
  });
});
