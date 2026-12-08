import crypto from 'node:crypto';
import { ProblemException } from '../global-exception.filter.js';
import { AuthenticatedCaller, AuthenticationError, RequestAuthenticator } from '../request-auth.js';
import type { Role } from './roles.js';

type HeaderBag = Record<string, string | string[] | undefined>;

const correlationOf = (headers: HeaderBag) => String(headers['x-correlation-id'] ?? 'unknown');

/**
 * The headers to authenticate with when the URL names the company. Only a token gets it filled
 * in: its membership is then looked up. Test headers stay exactly as the test sent them.
 */
export function withCompany(headers: HeaderBag, companyId: string | undefined): HeaderBag {
  const token = String(headers.authorization ?? '').startsWith('Bearer ');
  return companyId && token ? { ...headers, 'x-tenant-id': companyId } : headers;
}

/**
 * A signed-in person who names a company must belong to it, for reading as much as for writing.
 * Test headers (NODE_ENV=test only) inject identity directly and are left alone.
 */
export function assertCompanyMember(caller: AuthenticatedCaller, correlationId = 'unknown'): void {
  if (caller.via === 'token' && caller.tenantId && !caller.role) {
    throw new ProblemException(403, 'Forbidden', 'You are not a member of this company.', correlationId);
  }
}

/**
 * Signed in, a member of `companyId`, and (when `roles` is given) holding one of them.
 * Membership is always looked up for `companyId`, whatever company header was sent.
 */
export async function requireMember(
  authenticator: RequestAuthenticator,
  headers: HeaderBag,
  companyId: string | undefined,
  roles?: Role[]
): Promise<{ personId: string; tenantId: string; role: Role }> {
  const correlationId = correlationOf(headers);
  const signIn = () => new ProblemException(401, 'Unauthorized', 'Sign in to continue.', correlationId);
  let caller: AuthenticatedCaller;
  try {
    caller = await authenticator.authenticate(withCompany(headers, companyId));
  } catch (err) {
    if (err instanceof AuthenticationError) throw signIn();
    throw err;
  }
  if (!caller.personId || caller.personId === 'system') throw signIn();
  if (!companyId || caller.tenantId !== companyId || !caller.role) {
    throw new ProblemException(403, 'Forbidden', 'You are not a member of this company.', correlationId);
  }
  if (roles && !roles.includes(caller.role)) {
    throw new ProblemException(403, 'Forbidden', `Only these roles can do this: ${roles.join(', ')}.`, correlationId);
  }
  return { personId: caller.personId, tenantId: companyId, role: caller.role };
}

/** Constant-time check of the x-service-key header that internal routes require. */
export function serviceKeyMatches(actual: unknown, expected: string | undefined): boolean {
  if (typeof actual !== 'string' || !actual || !expected) return false;
  const hash = (value: string) => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(hash(actual), hash(expected));
}

/** Any signed-in person. Returns their id. */
export async function requireSignedIn(authenticator: RequestAuthenticator, headers: HeaderBag): Promise<string> {
  const signIn = () => new ProblemException(401, 'Unauthorized', 'Sign in to continue.', correlationOf(headers));
  try {
    const caller = await authenticator.authenticate({ ...headers, 'x-tenant-id': undefined });
    if (!caller.personId || caller.personId === 'system') throw signIn();
    return caller.personId;
  } catch (err) {
    if (err instanceof AuthenticationError) throw signIn();
    throw err;
  }
}
