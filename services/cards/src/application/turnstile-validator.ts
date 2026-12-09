export interface TurnstileValidator {
  validateToken(token: string | undefined, clientIp: string): Promise<boolean>;
}

export class BypassTurnstileValidator implements TurnstileValidator {
  constructor(private readonly allowEmptyInNonProd = true) {}

  async validateToken(token: string | undefined, _clientIp: string): Promise<boolean> {
    if (token === 'turnstile-test-fail') {
      return false;
    }
    if (token === 'turnstile-test-pass') {
      return true;
    }
    if (!token && this.allowEmptyInNonProd) {
      return true;
    }
    // Any other token in test/dev
    return Boolean(token);
  }
}

export class CloudflareTurnstileValidator implements TurnstileValidator {
  constructor(private readonly secretKey: string) {}

  async validateToken(token: string | undefined, clientIp: string): Promise<boolean> {
    if (!token) {
      return false;
    }

    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          secret: this.secretKey,
          response: token,
          remoteip: clientIp,
        }),
      });

      if (!response.ok) {
        return false;
      }

      const outcome = (await response.json()) as { success: boolean };
      return outcome.success === true;
    } catch {
      return false;
    }
  }
}

/**
 * Cloudflare when TURNSTILE_SECRET is set; the test bypass outside production. Production refuses to start
 * without the secret, because spam would otherwise reach customers' WhatsApp and cost money per message.
 */
export function selectTurnstileValidator(nodeEnv: string, secret: string | undefined): TurnstileValidator {
  if (secret) return new CloudflareTurnstileValidator(secret);
  if (nodeEnv === 'production') {
    throw new Error('TURNSTILE_SECRET is required in production (Cloudflare Turnstile secret key for the share-your-details forms)');
  }
  return new BypassTurnstileValidator();
}
