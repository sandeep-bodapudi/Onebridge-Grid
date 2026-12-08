/**
 * Support view: OneBridge staff looking at a customer's account with the customer's consent.
 * Its tokens carry `impersonationSessionId`. They can only read, and stop working the moment
 * the session ends. Every service installs supportViewMiddleware, so this holds everywhere.
 */

export interface SupportSessionLookup {
  isActive(sessionId: string): Promise<boolean>;
}

/** Asks identity on every request, so ending a session takes effect at once. Fails closed. */
export class HttpSupportSessionLookup implements SupportSessionLookup {
  constructor(
    private readonly identityApiUrl: string,
    private readonly serviceKey: string
  ) {}

  async isActive(sessionId: string): Promise<boolean> {
    try {
      const url = `${this.identityApiUrl.replace(/\/+$/, '')}/internal/support-sessions/${encodeURIComponent(sessionId)}`;
      const res = await fetch(url, { headers: { 'x-service-key': this.serviceKey }, signal: AbortSignal.timeout(5000) });
      return res.ok && ((await res.json()) as { active?: boolean }).active === true;
    } catch {
      return false;
    }
  }
}

/**
 * The support session named by a bearer token, if any. The signature is NOT checked here: this is
 * only used to refuse things, and the endpoint's own sign-in check still verifies the token.
 */
export function supportSessionOf(authorization: unknown): string | undefined {
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(authorization.slice(7).split('.')[1] ?? '', 'base64url').toString());
    return typeof payload?.impersonationSessionId === 'string' ? payload.impersonationSessionId : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Where the ops console is served from, when it is not on the web app's own origin.
 * Development runs it on port 3004; production sets OPS_URL only if it is hosted separately.
 */
export function opsOrigins(): string[] {
  const url = process.env.OPS_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3004');
  return url ? [url.replace(/\/+$/, '')] : [];
}

interface Req {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}
interface Res {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(body: string): unknown;
}

export function supportViewMiddleware(options: { denyAll?: boolean; lookup?: SupportSessionLookup } = {}) {
  const lookup =
    options.lookup ??
    new HttpSupportSessionLookup(
      process.env.IDENTITY_API_URL || 'http://localhost:4001',
      process.env.INTERNAL_SERVICE_KEY || 'test-internal-service-key-at-least-32-chars-12345'
    );

  return (req: Req, res: Res, next: () => void): void => {
    const sessionId = supportSessionOf(req.headers.authorization);
    if (!sessionId) return next();

    const refuse = (status: number, title: string, detail: string) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/problem+json');
      const correlationId = String(req.headers['x-correlation-id'] ?? 'unknown');
      res.end(JSON.stringify({ type: 'about:blank', title, status, detail, correlationId }));
    };

    if (options.denyAll) return refuse(403, 'Forbidden', 'OneBridge support cannot open private conversations.');
    if (!['GET', 'HEAD', 'OPTIONS'].includes((req.method ?? '').toUpperCase())) {
      return refuse(403, 'Forbidden', 'This is a support view: nothing can be changed.');
    }
    void lookup.isActive(sessionId).then((active) =>
      active ? next() : refuse(401, 'Unauthorized', 'This support session has ended.')
    );
  };
}
