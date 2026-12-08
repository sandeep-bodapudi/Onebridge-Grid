/**
 * Answers "not found" for a switched-off feature's endpoints. The one table of
 * which paths belong to which feature is below.
 */
import type { FeatureKey } from './feature-flags.js';
import { HttpMembershipRoleLookup, MembershipRoleLookup, verifyAccessToken } from './request-auth.js';

type Rule = [path: RegExp, feature: FeatureKey];

const GATED_PATHS: Record<string, Rule[]> = {
  social: [
    [/^\/(posts|comments|feed|me\/post-drafts)(\/|$)/i, 'network_feed'],
    [/^\/(follows|me\/following)(\/|$)|^\/(companies|members)\/[^/]+\/followers(\/|$)/i, 'network_profiles_directory'],
  ],
  graph: [[/^\/(orgs|companies)\//i, 'network_relationships']],
  requirements: [[/^\/(requirements|me\/requirements|board)(\/|$)|^\/orgs\/[^/]+\/matched-requirements/i, 'network_requirements']],
  search: [[/^\/(search|directory)(\/|$)/i, 'network_profiles_directory']],
  profiles: [[/^\/(members|me\/work-history)(\/|$)/i, 'network_profiles_directory']],
  calls: [[/^\/(call-requests|me\/call-requests)(\/|$)|^\/orgs\/[^/]+\/call-requests/i, 'request_a_call']],
  payments: [[/^\/nfc(\/|$)/i, 'nfc_orders']],
  cards: [[/^\/nfc\/proofs(\/|$)/i, 'nfc_orders']],
  identity: [[/^\/students(\/|$)/i, 'student_plan']],
  analytics: [[/^\/analytics\/timeseries(\/|$)/i, 'analytics_advanced']],
};

export interface FeatureCaller {
  /** The company the request is made for, when it names one the caller really belongs to. */
  tenantId?: string;
  /** Set instead when a signed-in request names no company. */
  personId?: string;
}
export type FeatureReader = (caller: FeatureCaller) => Promise<readonly string[]>;

/** Reads the switched-on features from identity, remembered for a minute. */
export function httpFeatureReader(identityApiUrl: string, internalServiceKey: string, ttlMs = 60_000): FeatureReader {
  const cache = new Map<string, { enabled: string[]; expiresAt: number }>();
  const base = identityApiUrl.replace(/\/+$/, '');
  return async ({ tenantId, personId }) => {
    const path = personId
      ? `/internal/flags/person?personId=${encodeURIComponent(personId)}`
      : `/flags/public${tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : ''}`;
    const hit = cache.get(path);
    if (hit && hit.expiresAt > Date.now()) return hit.enabled;
    const res = await fetch(`${base}${path}`, {
      headers: personId ? { 'x-service-key': internalServiceKey } : {},
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) throw new Error(`Feature lookup failed with status ${res.status}`);
    const { enabled } = (await res.json()) as { enabled: string[] };
    cache.set(path, { enabled, expiresAt: Date.now() + ttlMs });
    return enabled;
  };
}

interface GateRequest {
  method?: string;
  path?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
}
interface GateResponse {
  status(code: number): { json(body: unknown): unknown };
}

export interface FeatureGateOptions {
  service: string;
  jwtSecret: string;
  internalServiceKey: string;
  identityApiUrl: string;
  read?: FeatureReader;
  roles?: MembershipRoleLookup;
}

/** Automated tests of switched-off features turn them all on this way; production ignores it. */
export const allFeaturesForcedOn = (): boolean => process.env.NODE_ENV !== 'production' && process.env.FEATURE_FLAGS_OVERRIDE === 'all';

export function featureGate(options: FeatureGateOptions) {
  const rules = GATED_PATHS[options.service] ?? [];
  const read = options.read ?? httpFeatureReader(options.identityApiUrl, options.internalServiceKey);
  const roles = options.roles ?? new HttpMembershipRoleLookup(options.identityApiUrl, options.internalServiceKey);

  /** Who is asking, taken only from a signed token: their company, or themselves. */
  async function callerOf(req: GateRequest, path: string): Promise<FeatureCaller> {
    const header = (name: string) => {
      const value = req.headers[name];
      return Array.isArray(value) ? value[0] : value;
    };
    const claimed = header('x-act-as-company') || header('x-tenant-id') || /^\/orgs\/([^/]+)/i.exec(path)?.[1];
    const token = /^Bearer (.+)$/.exec(header('authorization') ?? '')?.[1];
    if (!token) return {};
    try {
      const { personId } = verifyAccessToken(token.trim(), options.jwtSecret);
      if (!claimed) return { personId };
      return (await roles.getRole(personId, claimed)) ? { tenantId: claimed } : {};
    } catch {
      return {};
    }
  }

  return (req: GateRequest, res: GateResponse, next: (err?: unknown) => void): void => {
    const path = req.path ?? (req.url ?? '/').split('?')[0];
    const rule = rules.find(([pattern]) => pattern.test(path));
    if (!rule || allFeaturesForcedOn() || req.method === 'OPTIONS') return next();

    const notFound = () =>
      void res.status(404).json({ type: 'https://tools.ietf.org/html/rfc7807', title: 'Not Found', status: 404, detail: 'Not found' });
    callerOf(req, path)
      .then(read)
      .then((enabled) => (enabled.includes(rule[1]) ? next() : notFound()))
      .catch(notFound); // If the switch cannot be read, the feature stays off.
  };
}
