import { ProblemException } from '../global-exception.filter.js';
import { Logger } from '../logger.js';
import { AuthenticationError, RequestAuthenticator } from '../request-auth.js';
import { assertPlatformRole } from './guard.js';
import type { PlatformRole } from './roles.js';

type HeaderBag = Record<string, string | string[] | undefined>;

/**
 * Every ops endpoint starts here. Returns the signed-in staff member's id.
 * 401 without a valid sign-in, 403 without one of `roles` (super_admin passes any).
 * The id comes from the verified token: never take it from the request body.
 */
export async function requireStaff(
  authenticator: RequestAuthenticator,
  headers: HeaderBag,
  roles: PlatformRole[]
): Promise<string> {
  const correlationId = String(headers['x-correlation-id'] ?? 'unknown');
  const signIn = () => new ProblemException(401, 'Unauthorized', 'Sign in to continue.', correlationId);
  let caller;
  try {
    // Staff access never depends on a company, so skip the membership lookup.
    caller = await authenticator.authenticate({ ...headers, 'x-tenant-id': undefined });
  } catch (err) {
    if (err instanceof AuthenticationError) throw signIn();
    throw err;
  }
  if (!caller.personId || caller.personId === 'system') throw signIn();
  assertPlatformRole(caller.platformRoles, roles, correlationId);
  return caller.personId;
}

/** One line per staff change: who, what, on which record and company. Ids only, no personal data. */
export function logStaffAction(staffId: string, action: string, target: { id?: string; tenantId?: string } = {}): void {
  Logger.log('staff.action', { staffId, action, targetId: target.id, tenantId: target.tenantId });
}
