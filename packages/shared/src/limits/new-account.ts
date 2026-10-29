export interface AccountLimits {
  maxFollowsPerDay: number;
  maxMessageRequestsPerDay: number;
  maxCallRequestsPerMonth: number;
  maxPostsPerDay: number;
}

export const NEW_ACCOUNT_MAX_AGE_DAYS = 7;

export const NEW_ACCOUNT_LIMITS: AccountLimits = {
  maxFollowsPerDay: 10,
  maxMessageRequestsPerDay: 5,
  maxCallRequestsPerMonth: 1,
  maxPostsPerDay: 3,
};

export const STANDARD_ACCOUNT_LIMITS: AccountLimits = {
  maxFollowsPerDay: 100,
  maxMessageRequestsPerDay: 50,
  maxCallRequestsPerMonth: 5,
  maxPostsPerDay: 20,
};

/**
 * Checks if an account is considered a new account (< 7 days old and not KYB-verified).
 */
export function isNewAccount(
  accountCreatedAt: string | Date,
  isKybVerified = false,
  now: Date = new Date()
): boolean {
  if (isKybVerified) {
    return false;
  }
  const createdDate = typeof accountCreatedAt === 'string' ? new Date(accountCreatedAt) : accountCreatedAt;
  const ageMs = now.getTime() - createdDate.getTime();
  const maxAgeMs = NEW_ACCOUNT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  return ageMs < maxAgeMs;
}

/**
 * Gets the operational rate limits applicable to an account based on age and verification.
 */
export function getAccountLimits(
  accountCreatedAt: string | Date,
  isKybVerified = false,
  now: Date = new Date()
): AccountLimits {
  return isNewAccount(accountCreatedAt, isKybVerified, now)
    ? NEW_ACCOUNT_LIMITS
    : STANDARD_ACCOUNT_LIMITS;
}
