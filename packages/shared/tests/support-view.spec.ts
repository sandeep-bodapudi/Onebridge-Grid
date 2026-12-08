import { describe, it, expect, vi } from 'vitest';
import { supportViewMiddleware } from '../src/support-view';

const token = (claims: object) => `Bearer h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;
const support = token({ sub: 'owner_1', impersonationSessionId: 'sess_1' });

async function run(method: string, authorization: string, options: { active?: boolean; denyAll?: boolean } = {}) {
  const next = vi.fn();
  const res = { statusCode: 200, setHeader: vi.fn(), end: vi.fn() };
  const middleware = supportViewMiddleware({ denyAll: options.denyAll, lookup: { isActive: async () => options.active ?? true } });
  middleware({ method, headers: { authorization } }, res, next);
  await new Promise((resolve) => setImmediate(resolve));
  return { passed: next.mock.calls.length === 1, status: res.statusCode };
}

describe('supportViewMiddleware', () => {
  it('leaves ordinary sign-ins alone, reads and writes alike', async () => {
    expect(await run('POST', token({ sub: 'p' }), { active: false })).toEqual({ passed: true, status: 200 });
  });

  it('lets a live support session read', async () => {
    expect(await run('GET', support)).toEqual({ passed: true, status: 200 });
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('refuses %s from a support view', async (method) => {
    expect(await run(method, support)).toEqual({ passed: false, status: 403 });
  });

  it('refuses reading once the session has ended', async () => {
    expect(await run('GET', support, { active: false })).toEqual({ passed: false, status: 401 });
  });

  it('can refuse everything (private chats)', async () => {
    expect(await run('GET', support, { denyAll: true })).toEqual({ passed: false, status: 403 });
  });
});
