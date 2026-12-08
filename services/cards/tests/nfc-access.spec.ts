import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { RequestAuthenticator } from '@onebridge/shared';
import { ProofController } from '../src/presentation/proof.controller.js';
import { NfcChipController } from '../src/presentation/nfc-chip.controller.js';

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
const proofs = new ProofController(stub<ConstructorParameters<typeof ProofController>[0]>(), authenticator);
const chips = new NfcChipController(stub<ConstructorParameters<typeof NfcChipController>[0]>(), authenticator);

type Headers = Record<string, string>;
const routes: [string, (headers: Headers) => Promise<unknown>][] = [
  ['create proof', (h) => proofs.createProof(h, {} as unknown as Parameters<ProofController['createProof']>[1])],
  ['view proof', (h) => proofs.getProof(h, 'proof_1')],
  ['approve proof', (h) => proofs.approveProof(h, 'proof_1')],
  ['print file', (h) => proofs.getPrintPdf(h, 'proof_1', {} as unknown as Parameters<ProofController['getPrintPdf']>[2])],
  ['activate chip', (h) => chips.activateChip(h, 'uid_1', { targetUrl: 'https://example.com' })],
  ['disable chip', (h) => chips.disableChip(h, 'uid_1', {})],
  ['reassign chip', (h) => chips.reassignChip(h, 'uid_1', { newUid: 'uid_2', targetUrl: 'https://example.com' })],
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
