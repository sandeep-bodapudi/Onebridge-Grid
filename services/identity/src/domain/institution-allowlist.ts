const FREEMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'protonmail.com',
  'proton.me',
  'zoho.com',
  'rediffmail.com',
  'mail.com',
  'gmx.com',
  'yandex.com',
]);

export interface DomainValidationResult {
  allowed: boolean;
  domain?: string;
  isFreemail?: boolean;
  requiresSecondaryProof?: boolean;
  reason?: string;
}

export function extractEmailDomain(email: string): string | null {
  if (!email || typeof email !== 'string') return null;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  return parts[1];
}

export function isFreemailDomain(emailOrDomain: string): boolean {
  const domain = emailOrDomain.includes('@')
    ? extractEmailDomain(emailOrDomain)
    : emailOrDomain.trim().toLowerCase();
  if (!domain) return false;
  return FREEMAIL_DOMAINS.has(domain);
}

export function validateInstitutionEmailDomain(
  email: string,
  customAllowlist?: Set<string>
): DomainValidationResult {
  const domain = extractEmailDomain(email);
  if (!domain) {
    return {
      allowed: false,
      reason: 'Invalid email address format',
    };
  }

  if (isFreemailDomain(domain)) {
    return {
      allowed: false,
      domain,
      isFreemail: true,
      reason: 'Freemail domains (e.g. Gmail, Yahoo, Outlook) are not permitted. Please use your official college email or request senior review.',
    };
  }

  if (customAllowlist && customAllowlist.has(domain)) {
    return { allowed: true, domain };
  }

  // Institutional patterns: .ac.in, .edu, .edu.in
  if (domain.endsWith('.ac.in') || domain.endsWith('.edu') || domain.endsWith('.edu.in')) {
    return { allowed: true, domain };
  }

  return {
    allowed: false,
    domain,
    requiresSecondaryProof: true,
    reason: 'Institutional domain not found in allowlist. You may submit secondary proof (bonafide certificate or fee receipt) for senior review.',
  };
}
