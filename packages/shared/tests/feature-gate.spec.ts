import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import crypto from 'node:crypto';
import { featureGate, FeatureReader } from '../src/feature-gate.js';

const SECRET = 'test-jwt-secret-that-is-long-enough-123';
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
const token = (sub: string) => {
  const body = `${b64({ alg: 'HS256' })}.${b64({ sub, type: 'access', exp: Math.floor(Date.now() / 1000) + 60 })}`;
  return `${body}.${crypto.createHmac('sha256', SECRET).update(body).digest('base64url')}`;
};

// Only company "pilot" has the feed on; only "member" belongs to it.
const read: FeatureReader = async ({ tenantId, personId }) => (tenantId === 'pilot' || personId === 'member' ? ['network_feed'] : []);
const gate = featureGate({
  service: 'social',
  jwtSecret: SECRET,
  internalServiceKey: 'k',
  identityApiUrl: 'http://identity.invalid',
  read,
  roles: { getRole: async (personId, tenantId) => (personId === 'member' && tenantId === 'pilot' ? { role: 'owner' } : null) },
});

const call = (path: string, headers: Record<string, string> = {}, run = gate) =>
  new Promise<number>((resolve) => {
    run({ method: 'GET', path, headers }, { status: (code) => ({ json: () => resolve(code) }) }, () => resolve(200));
  });

describe('feature gate', () => {
  let before: string | undefined;
  beforeEach(() => {
    before = process.env.FEATURE_FLAGS_OVERRIDE;
    delete process.env.FEATURE_FLAGS_OVERRIDE;
  });
  afterEach(() => {
    if (before === undefined) delete process.env.FEATURE_FLAGS_OVERRIDE;
    else process.env.FEATURE_FLAGS_OVERRIDE = before;
  });

  it('answers 404 for a switched-off feature, whatever the letter case', async () => {
    expect(await call('/feed')).toBe(404);
    expect(await call('/Feed/')).toBe(404);
    expect(await call('/posts/1/comments')).toBe(404);
  });

  it('leaves other paths alone', async () => {
    expect(await call('/healthz')).toBe(200);
    expect(await call('/feedback')).toBe(200);
  });

  it('opens the feature to a signed-in member of a company that has it', async () => {
    expect(await call('/feed', { authorization: `Bearer ${token('member')}`, 'x-act-as-company': 'pilot' })).toBe(200);
  });

  it('looks at the signed-in person when the request names no company', async () => {
    expect(await call('/feed', { authorization: `Bearer ${token('member')}` })).toBe(200);
    expect(await call('/feed', { authorization: `Bearer ${token('stranger')}` })).toBe(404);
  });

  it('is not fooled by naming another company', async () => {
    expect(await call('/feed', { authorization: `Bearer ${token('stranger')}`, 'x-act-as-company': 'pilot' })).toBe(404);
    expect(await call('/feed', { 'x-act-as-company': 'pilot' })).toBe(404);
  });

  it('stays off when the switch cannot be read', async () => {
    const broken = featureGate({ service: 'social', jwtSecret: SECRET, internalServiceKey: 'k', identityApiUrl: '', read: async () => Promise.reject(new Error('down')) });
    expect(await call('/feed', {}, broken)).toBe(404);
  });

  it('cannot be switched off by the test setting in production', async () => {
    const env = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    process.env.FEATURE_FLAGS_OVERRIDE = 'all';
    try {
      expect(await call('/feed')).toBe(404);
    } finally {
      process.env.NODE_ENV = env;
    }
  });
});
