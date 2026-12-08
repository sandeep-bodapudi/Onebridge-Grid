/**
 * Calls every endpoint of the production API the way an outsider would.
 * Build first (packages and services), then: pnpm check:endpoints
 */
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startProductionApi } from '../../scripts/lib/start-api.mjs';
import { FEATURE_KEYS } from '../../packages/shared/src/feature-flags';
import { discoverRoutes } from './discover-routes';
import { ENDPOINTS } from './endpoint-inventory';
import { KNOWN_OPEN_UNTIL_PHASE_2 } from './known-open';

const MY_COMPANY = 'company-a';
const OTHER_COMPANY = 'company-b';
const MEMBER = 'person-a';
const REFUSED = [401, 403];

type Api = Awaited<ReturnType<typeof startProductionApi>>;
let api: Api;
let memberToken: string;

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Which staff role each ops area belongs to (super_admin passes everything). */
function staffRoleFor(route: string): string {
  if (route.includes('ops/flags')) return 'super_admin';
  if (route.includes('ops/impersonate') || route.includes('ops/support-requests')) return 'support';
  if (route.includes('nfc-orders')) return 'fulfilment';
  if (route.includes('ops/notifications')) return 'support';
  return 'ops_reviewer';
}

function signAccessToken(personId: string, secret: string, platformRoles?: string[]): string {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: personId, sessionId: 'check', type: 'access', exp: Math.floor(Date.now() / 1000) + 900, platformRoles })}`;
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`;
}

/** Calls a route with its parameters filled in and returns the status code. */
async function call(route: string, headers: Record<string, string>, companyId = OTHER_COMPANY): Promise<number> {
  const [method, full] = route.split(' ');
  const url = full
    .replaceAll(String.fromCharCode(92), '')
    .replace(/\/:(tenantId|orgId)(?=\/|$)/g, `/${companyId}`)
    .replace(/\/orgs\/:id(?=\/|$|:)/g, `/orgs/${companyId}`)
    .replace(/\/:[A-Za-z]+/g, '/probe');
  const hasBody = method !== 'GET' && method !== 'DELETE';
  const res = await fetch(`${api.baseUrl}/${url}`, {
    method,
    redirect: 'manual',
    headers: { ...(hasBody ? { 'content-type': 'application/json' } : {}), ...headers },
    body: hasBody ? '{}' : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  await res.arrayBuffer();
  return res.status;
}

/** What an attacker can type without any account. */
const forgedHeaders = {
  'x-tenant-id': OTHER_COMPANY,
  'x-user-id': 'someone',
  'x-person-id': 'someone',
  'x-user-role': 'owner',
  'x-role': 'ops_reviewer',
  'x-platform-roles': 'super_admin',
  'x-service-key': 'anything',
};

const accessOf = (route: string) => {
  const entry = ENDPOINTS[route];
  return typeof entry === 'string' ? entry : entry?.access;
};

describe('endpoint inventory', () => {
  it('classifies every route in the code, and nothing that is gone', () => {
    const inCode = discoverRoutes();
    expect(inCode.filter((r) => !ENDPOINTS[r])).toEqual([]);
    expect(Object.keys(ENDPOINTS).filter((r) => !inCode.includes(r))).toEqual([]);
  });

  it('gives a reason for every public route', () => {
    const missing = Object.entries(ENDPOINTS).filter(([, e]) => typeof e !== 'string' && !e.reason.trim());
    expect(missing).toEqual([]);
  });
});

describe('endpoint access on the production API', () => {
  beforeAll(async () => {
    api = await startProductionApi({ port: 8181, appUrl: 'http://localhost:3180', webPublicUrl: 'http://localhost:3181' });
    memberToken = signAccessToken(MEMBER, api.env.JWT_SECRET);
    // The member owns company A and has nothing to do with company B.
    const created = await fetch(`${api.baseUrl}/identity/internal/memberships`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-service-key': api.env.INTERNAL_SERVICE_KEY },
      body: JSON.stringify({ personId: MEMBER, orgId: MY_COMPANY, role: 'owner' }),
    });
    expect(created.status).toBe(201);
    // A switched-off feature answers 404 to everyone, which would hide who may call it. Switch all on.
    const staff = signAccessToken('staff-1', api.env.JWT_SECRET, ['super_admin']);
    for (const key of FEATURE_KEYS) {
      const set = await fetch(`${api.baseUrl}/identity/ops/flags/${key}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${staff}` },
        body: JSON.stringify({ description: key, enabled: true }),
      });
      expect(set.status).toBe(200);
    }
  }, 200_000);

  afterAll(async () => {
    await api?.stop();
  }, 60_000);

  it('refuses strangers, forged headers, ordinary members on staff pages and other companies', async () => {
    const holes: string[] = [];
    const answers: string[] = [];
    const expectStatus = (name: string, status: number, allowed: number[]) => {
      if (allowed.includes(status)) return;
      holes.push(name);
      answers.push(`${status}  ${name}`);
    };
    const protectedRoutes = Object.keys(ENDPOINTS).filter((r) => accessOf(r) !== 'public');
    const bearer = { authorization: `Bearer ${memberToken}` };

    for (const route of protectedRoutes) {
      const access = accessOf(route);
      expectStatus(`no sign-in: ${route}`, await call(route, {}), REFUSED);
      expectStatus(`forged headers: ${route}`, await call(route, forgedHeaders), REFUSED);
      if (access === 'staff') {
        expectStatus(`ordinary member: ${route}`, await call(route, { ...bearer, 'x-tenant-id': MY_COMPANY }, MY_COMPANY), REFUSED);
      }
      if (access === 'company') {
        expectStatus(`other company: ${route}`, await call(route, { ...bearer, 'x-tenant-id': OTHER_COMPANY }), [...REFUSED, 404]);
      }
    }
    // A public route with a side door: with a company header it returns that company's chip record.
    const chip = 'GET cards/nfc/chips/:uid/status';
    expectStatus(`forged headers: ${chip}`, await call(chip, { 'x-tenant-id': OTHER_COMPANY }), [...REFUSED, 404]);

    console.log(`Checked ${protectedRoutes.length} protected routes of ${Object.keys(ENDPOINTS).length}; ${holes.length} known holes.`);
    for (const line of answers) console.log(line);
    // Equal, not "subset": a new hole fails, and so does a fixed one still on the list.
    expect(holes.sort()).toEqual([...KNOWN_OPEN_UNTIL_PHASE_2].sort());
  }, 300_000);

  it('lets a support view change nothing, anywhere, and read nothing once it has ended', async () => {
    // A well-signed token for the member's own company whose support session does not exist.
    const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: MEMBER, sessionId: 'x', type: 'access', impersonationSessionId: 'ended', impersonatedBy: 'staff-1', exp: Math.floor(Date.now() / 1000) + 900 })}`;
    const headers = { authorization: `Bearer ${body}.${createHmac('sha256', api.env.JWT_SECRET).update(body).digest('base64url')}`, 'x-tenant-id': MY_COMPANY };
    const allowed: string[] = [];
    for (const route of Object.keys(ENDPOINTS)) {
      const status = await call(route, headers, MY_COMPANY);
      if (!REFUSED.includes(status)) allowed.push(`${status}  ${route}`);
    }
    expect(allowed).toEqual([]);
  }, 300_000);

  it('lets the right staff role in and keeps other staff out', async () => {
    const wrong: string[] = [];
    const staffRoutes = Object.keys(ENDPOINTS).filter((r) => accessOf(r) === 'staff');
    const as = (role: string) => ({ authorization: `Bearer ${signAccessToken('staff-1', api.env.JWT_SECRET, [role])}` });
    for (const route of staffRoutes) {
      const role = staffRoleFor(route);
      const allowed = await call(route, as(role));
      if (REFUSED.includes(allowed)) wrong.push(`${role} refused (${allowed}): ${route}`);
      const other = role === 'fulfilment' ? 'support' : 'fulfilment';
      const refused = await call(route, as(other));
      if (!REFUSED.includes(refused) && !KNOWN_OPEN_UNTIL_PHASE_2.includes(`ordinary member: ${route}`)) {
        wrong.push(`${other} allowed (${refused}): ${route}`);
      }
    }
    console.log(`Checked ${staffRoutes.length} staff routes with the right and a wrong role.`);
    expect(wrong).toEqual([]);
  }, 300_000);
});
