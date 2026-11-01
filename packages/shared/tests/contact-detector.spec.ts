import { describe, it, expect } from 'vitest';
import { detectContactInfo, assertNoContactInfo } from '../src/contact-detector.js';

describe('Contact Detector (D-CONTACT)', () => {
  it('should detect 10-digit Indian phone numbers with various prefixes and separators', () => {
    const samples = [
      'Call me on 9849012345 for details',
      'Phone: +91 98490 12345',
      'Mobile: +91-98490-12345',
      'Reach us at 098490 12345',
      'WhatsApp: 9 8 4 9 0 1 2 3 4 5',
    ];
    for (const text of samples) {
      const res = detectContactInfo(text);
      expect(res.hasContactInfo, `Failed for: ${text}`).toBe(true);
      expect(() => assertNoContactInfo(text)).toThrowError(/Use chat or request a call instead/);
    }
  });

  it('should detect email addresses including obfuscated patterns', () => {
    const samples = [
      'Email us at sales@example.com',
      'Contact: john.doe+business@sub.example.co.in',
      'Write to sales at example dot com',
    ];
    for (const text of samples) {
      const res = detectContactInfo(text);
      expect(res.hasContactInfo, `Failed for: ${text}`).toBe(true);
      expect(() => assertNoContactInfo(text)).toThrowError(/Use chat or request a call instead/);
    }
  });

  it('should allow legitimate business copy with quantities, dates, and prices without contact info', () => {
    const samples = [
      'Looking for 500 MT of TMT steel bars for delivery in Hyderabad by Nov 2026.',
      'Special expo offer: ₹45,000 per unit for orders above 100 units.',
      'Join us at stall 42 at the Mumbai ChemTech Expo on 15-11-2026.',
    ];
    for (const text of samples) {
      expect(detectContactInfo(text).hasContactInfo).toBe(false);
      expect(() => assertNoContactInfo(text)).not.toThrow();
    }
  });
});
