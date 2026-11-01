/**
 * Contact Information Detection (D-CONTACT).
 *
 * OneBridge Grid strictly forbids direct personal contact details (phone numbers,
 * email addresses, external messaging handles) from appearing in public posts, comments,
 * and buyer requirement RFQs.
 *
 * Rejection message invariant: "Use chat or request a call instead"
 */

export interface ContactDetectionResult {
  hasContactInfo: boolean;
  matches: string[];
}

export class ContactInfoDetectedError extends Error {
  public readonly code = 'contact_info_detected';
  public readonly status = 400;

  constructor(message = 'Direct contact details are not permitted. Use chat or request a call instead.', public readonly matches: string[] = []) {
    super(message);
    this.name = 'ContactInfoDetectedError';
  }
}

// Indian mobile regex: 10 digits starting with 6, 7, 8, or 9, optionally prefixed with +91 or 0,
// and tolerating whitespace or hyphens between digits.
const PHONE_PATTERN = /(?:^|[^\d+])(?:(?:\+91|0)[ -]?)?[6-9](?:[ -]?\d){9}(?:$|[^\d])/gi;

// Standard email address pattern
const EMAIL_PATTERN = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/gi;

// Obfuscated email address pattern (e.g., "sales at example dot com" or "sales [at] domain [dot] com")
const OBFUSCATED_EMAIL_PATTERN = /\b[a-zA-Z0-9._%+-]+\s*(?:at|\[at\]|\(at\))\s*[a-zA-Z0-9.-]+\s*(?:dot|\[dot\]|\(dot\))\s*[a-zA-Z]{2,}\b/gi;

/**
 * Detects whether a given text string contains phone numbers or email addresses.
 */
export function detectContactInfo(text: string): ContactDetectionResult {
  if (!text || typeof text !== 'string') {
    return { hasContactInfo: false, matches: [] };
  }

  const matches: string[] = [];

  // Check phone matches
  const phoneMatches = text.match(PHONE_PATTERN);
  if (phoneMatches) {
    for (const raw of phoneMatches) {
      // Clean leading/trailing boundary non-digits (except +)
      const trimmed = raw.replace(/^[^\d+]+|[^\d]+$/g, '').trim();
      const digitsOnly = trimmed.replace(/\D/g, '');
      // Ensure digits count matches Indian phone length (10 digits, or 11 with leading 0, or 12 with 91)
      if (digitsOnly.length === 10 || (digitsOnly.length === 11 && digitsOnly.startsWith('0')) || (digitsOnly.length === 12 && digitsOnly.startsWith('91'))) {
        matches.push(trimmed);
      }
    }
  }

  // Check standard email matches
  const emailMatches = text.match(EMAIL_PATTERN);
  if (emailMatches) {
    matches.push(...emailMatches.map((e) => e.trim()));
  }

  // Check obfuscated email matches
  const obfuscatedMatches = text.match(OBFUSCATED_EMAIL_PATTERN);
  if (obfuscatedMatches) {
    matches.push(...obfuscatedMatches.map((e) => e.trim()));
  }

  return {
    hasContactInfo: matches.length > 0,
    matches,
  };
}

/**
 * Asserts that the provided text contains no contact details.
 * Throws ContactInfoDetectedError if any are detected.
 */
export function assertNoContactInfo(text: string, context = 'Content'): void {
  const result = detectContactInfo(text);
  if (result.hasContactInfo) {
    throw new ContactInfoDetectedError(
      `${context} contains direct contact information (${result.matches.join(', ')}). Use chat or request a call instead.`,
      result.matches
    );
  }
}
