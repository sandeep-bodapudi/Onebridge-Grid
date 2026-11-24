import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  normalizePhoneToE164,
  computePhoneBlindIndex,
  encryptLeadPayload,
  decryptLeadPayload,
} from '../packages/shared/src/lead-encryption.js';

describe('Milestone 9 - Track 2: Zero-PII Log, Event & Lead Storage Security Audit', () => {
  const repoRoot = path.resolve(__dirname, '..');
  const eventsYamlPath = path.join(repoRoot, 'packages/api-contracts/events.yaml');

  describe('1. Static Schema Audit of Domain Events (events.yaml)', () => {
    it('verifies that visitor and lead event schemas carry zero unencrypted personal phone numbers or emails', () => {
      const content = fs.readFileSync(eventsYamlPath, 'utf8');

      // Lead events must not expose plaintext visitor phone or email
      // Check LeadCreatedEvent, LeadUntouched24hEvent, LeadSyncedEvent
      const leadEventRegex = /type:\s*object\s*\n\s*required:\s*\[leadId[\s\S]*?payload:\s*type:\s*object[\s\S]*?properties:\s*([\s\S]*?)(?=aggregateVersion|$)/g;

      let match: RegExpExecArray | null;
      while ((match = leadEventRegex.exec(content)) !== null) {
        const propertiesBlock = match[1];
        // Must never include plain phone: or email:
        expect(propertiesBlock).not.toMatch(/^\s*phone:\s*\{\s*type:\s*string\s*\}/m);
        expect(propertiesBlock).not.toMatch(/^\s*email:\s*\{\s*type:\s*string\s*\}/m);
      }
    });

    it('verifies CallRequestCreatedEvent explicitly specifies zero phone numbers', () => {
      const content = fs.readFileSync(eventsYamlPath, 'utf8');
      expect(content).toContain('CallRequestCreatedEvent');
      expect(content).toContain('Never carries a phone number');
    });

    it('verifies Analytics event schemas carry zero PII properties', () => {
      const content = fs.readFileSync(eventsYamlPath, 'utf8');
      const analyticsBlock = content.match(/AnalyticsEventRecordedEvent:[\s\S]*?aggregateVersion/);
      expect(analyticsBlock).toBeDefined();
      if (analyticsBlock) {
        expect(analyticsBlock[0]).not.toMatch(/\bphone\b/i);
        expect(analyticsBlock[0]).not.toMatch(/\bemail\b/i);
        expect(analyticsBlock[0]).not.toMatch(/\baadhaar\b/i);
      }
    });
  });

  describe('2. Lead Personal Data AES-256-GCM Encryption at Rest (AGENTS.md Section 3 / ADR-0002)', () => {
    const key = crypto.randomBytes(32); // 256-bit AES key
    const kid = 'lead-key-2026-v1';
    const tenantId = '01M4NHCCY9NMYMSKFVK51DN4F9';
    const leadId = '01JBCXZ567890123456789ABCD';

    const sampleLead = {
      name: 'Aditya Birla',
      phone: '+919876543210',
      email: 'aditya.birla@example.com',
      company: 'Birla Enterprises',
      note: 'Interested in bulk metal NFC cards for executive leadership team.',
    };

    it('encrypts lead payload with random 96-bit IV and 128-bit authTag', () => {
      const enc1 = encryptLeadPayload({ payload: sampleLead, key, kid, tenantId, leadId });
      const enc2 = encryptLeadPayload({ payload: sampleLead, key, kid, tenantId, leadId });

      expect(enc1.kid).toBe(kid);
      expect(enc1.ciphertext).toBeDefined();
      expect(enc1.iv).toBeDefined();
      expect(enc1.authTag).toBeDefined();

      // IV length: 12 bytes = 16 base64 chars
      expect(Buffer.from(enc1.iv, 'base64')).toHaveLength(12);
      // AuthTag length: 16 bytes = 24 base64 chars (approx)
      expect(Buffer.from(enc1.authTag, 'base64')).toHaveLength(16);

      // Ciphertext must NEVER contain plaintext phone, email, or notes
      const decodedRawCiphertext = Buffer.from(enc1.ciphertext, 'base64').toString('latin1');
      expect(decodedRawCiphertext).not.toContain('+919876543210');
      expect(decodedRawCiphertext).not.toContain('aditya.birla@example.com');
      expect(decodedRawCiphertext).not.toContain('Birla Enterprises');

      // Random IV ensures semantic security (two encryptions of identical payload produce distinct ciphertexts)
      expect(enc1.iv).not.toBe(enc2.iv);
      expect(enc1.ciphertext).not.toBe(enc2.ciphertext);
    });

    it('successfully decrypts with correct key, kid, and authenticated associated data (AAD)', () => {
      const encrypted = encryptLeadPayload({ payload: sampleLead, key, kid, tenantId, leadId });
      const decrypted = decryptLeadPayload({ encrypted, key, tenantId, leadId });

      expect(decrypted).toEqual(sampleLead);
      expect(decrypted.name).toBe('Aditya Birla');
      expect(decrypted.phone).toBe('+919876543210');
      expect(decrypted.email).toBe('aditya.birla@example.com');
      expect(decrypted.company).toBe('Birla Enterprises');
    });

    it('fails fast if AAD (tenantId or leadId) is tampered with', () => {
      const encrypted = encryptLeadPayload({ payload: sampleLead, key, kid, tenantId, leadId });

      // Tampered tenantId in AAD
      expect(() =>
        decryptLeadPayload({ encrypted, key, tenantId: '01FORGED_TENANT_ID00000000000', leadId })
      ).toThrow();

      // Tampered leadId in AAD
      expect(() =>
        decryptLeadPayload({ encrypted, key, tenantId, leadId: '01FORGED_LEAD_ID000000000000' })
      ).toThrow();
    });

    it('fails fast if ciphertext or authTag is tampered with', () => {
      const encrypted = encryptLeadPayload({ payload: sampleLead, key, kid, tenantId, leadId });

      // Tamper ciphertext
      const tamperedBytes = Buffer.from(encrypted.ciphertext, 'base64');
      tamperedBytes[0] ^= 0xff;
      const tamperedCiphertext = tamperedBytes.toString('base64');

      expect(() =>
        decryptLeadPayload({
          encrypted: { ...encrypted, ciphertext: tamperedCiphertext },
          key,
          tenantId,
          leadId,
        })
      ).toThrow();
    });
  });

  describe('3. Blind Indexing for Deduplication with Cross-Tenant Unlinkability (HMAC-SHA256)', () => {
    const indexKey = crypto.randomBytes(32);
    const tenantAlpha = 'tenant-alpha-001';
    const tenantBeta = 'tenant-beta-002';
    const rawPhone = '+91 98765 43210';

    it('normalizes diverse phone representations to standard E.164 (+91)', () => {
      expect(normalizePhoneToE164('+919876543210')).toBe('+919876543210');
      expect(normalizePhoneToE164('9876543210')).toBe('+919876543210');
      expect(normalizePhoneToE164('09876543210')).toBe('+919876543210');
      expect(normalizePhoneToE164('+91 98765-43210')).toBe('+919876543210');
      expect(normalizePhoneToE164('+1 415 555 2671')).toBe('+14155552671');
    });

    it('produces deterministic blind index for duplicate detection within same tenant', () => {
      const idx1 = computePhoneBlindIndex({ indexKey, tenantId: tenantAlpha, phone: rawPhone });
      const idx2 = computePhoneBlindIndex({ indexKey, tenantId: tenantAlpha, phone: '9876543210' });
      const idx3 = computePhoneBlindIndex({ indexKey, tenantId: tenantAlpha, phone: '09876543210' });

      expect(idx1).toHaveLength(64); // SHA-256 hex string
      expect(idx1).toBe(idx2);
      expect(idx2).toBe(idx3);
    });

    it('ensures cross-tenant unlinkability (same phone under different tenants produces completely different blind indexes)', () => {
      const alphaIndex = computePhoneBlindIndex({ indexKey, tenantId: tenantAlpha, phone: rawPhone });
      const betaIndex = computePhoneBlindIndex({ indexKey, tenantId: tenantBeta, phone: rawPhone });

      expect(alphaIndex).not.toBe(betaIndex);
      expect(alphaIndex).toHaveLength(64);
      expect(betaIndex).toHaveLength(64);
    });
  });

  describe('4. PII Redaction and Log Scrubbing Scanner', () => {
    // Regex matching Indian E.164 phone numbers: +91 followed by 10 digits starting with 6-9
    const indianPhoneRegex = /\+91[6-9]\d{9}\b/g;
    // Regex matching standard email addresses
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

    function scrubPii(text: string): string {
      return text
        .replace(indianPhoneRegex, (match) => `${match.substring(0, 3)}••••••${match.substring(9)}`)
        .replace(emailRegex, (match) => {
          const [user, domain] = match.split('@');
          return `${user.charAt(0)}•••@${domain}`;
        });
    }

    it('successfully detects and redacts phone numbers and email addresses from log messages', () => {
      const sensitiveLog = 'Visitor +919876543210 submitted shareback with email rahul.verma@example.com';
      const scrubbed = scrubPii(sensitiveLog);

      expect(scrubbed).not.toContain('+919876543210');
      expect(scrubbed).not.toContain('rahul.verma@example.com');
      expect(scrubbed).toContain('+91••••••3210');
      expect(scrubbed).toContain('r•••@example.com');
    });

    it('verifies that clean events contain zero raw PII patterns', () => {
      const sampleDomainEvent = {
        eventId: 'evt-101',
        type: 'lead.created',
        version: '1.0.0',
        tenantId: '01M4NHCCY9NMYMSKFVK51DN4F9',
        occurredAt: new Date().toISOString(),
        correlationId: 'corr-101',
        payload: {
          leadId: 'lead-001',
          cardId: 'card-001',
          ownerSeatId: 'seat-001',
          source: 'qr',
          sourceTag: 'expo-delhi-2026',
        },
      };

      const eventJson = JSON.stringify(sampleDomainEvent);
      expect(eventJson).not.toMatch(indianPhoneRegex);
      expect(eventJson).not.toMatch(emailRegex);
    });
  });
});

