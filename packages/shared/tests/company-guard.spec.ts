import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { RequestAuthenticator } from '../src/request-auth';
import { requireMember, serviceKeyMatches, withCompany } from '../src/rbac/company-guard';

const SECRET = 'unit-test-jwt-secret-at-least-32-characters';
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

function bearer(personId: string): string {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: personId, sessionId: 's', type: 'access', exp: Math.floor(Date.now() / 1000) + 900 })}`;
  return `Bearer ${body}.${crypto.createHmac('sha256', SECRET).update(body).digest('base64url')}`;
}

// person_1 owns company_a and is an employee of company_e.
const roles: Record<string, 'owner' | 'employee'> = { company_a: 'owner', company_e: 'employee' };
const authenticator = new RequestAuthenticator({
  jwtSecret: SECRET,
  roleLookup: { getRole: async (_person, tenant) => (roles[tenant] ? { role: roles[tenant] } : null) },
  trustTestHeaders: false,
});
const headers = { authorization: bearer('person_1') };

describe('requireMember', () => {
  it('lets a member in, looking up the company named by the route and not the header', async () => {
    await expect(requireMember(authenticator, headers, 'company_a')).resolves.toMatchObject({ role: 'owner' });
    await expect(requireMember(authenticator, { ...headers, 'x-tenant-id': 'company_a' }, 'company_b')).rejects.toMatchObject({ status: 403 });
  });

  it('refuses a member without the needed role', async () => {
    await expect(requireMember(authenticator, headers, 'company_e', ['owner', 'admin'])).rejects.toMatchObject({ status: 403 });
  });

  it('refuses a stranger with forged headers', async () => {
    const forged = { 'x-tenant-id': 'company_a', 'x-user-id': 'person_1', 'x-user-role': 'owner' };
    await expect(requireMember(authenticator, forged, 'company_a')).rejects.toMatchObject({ status: 401 });
  });
});

describe('withCompany', () => {
  it('fills the company in for a token only', () => {
    expect(withCompany(headers, 'company_a')['x-tenant-id']).toBe('company_a');
    expect(withCompany({}, 'company_a')['x-tenant-id']).toBeUndefined();
  });
});

describe('serviceKeyMatches', () => {
  it('accepts only the exact configured key', () => {
    expect(serviceKeyMatches('k'.repeat(32), 'k'.repeat(32))).toBe(true);
    expect(serviceKeyMatches('anything', 'k'.repeat(32))).toBe(false);
    expect(serviceKeyMatches('', '')).toBe(false);
    expect(serviceKeyMatches(undefined, undefined)).toBe(false);
  });
});
