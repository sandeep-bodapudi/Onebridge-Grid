import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import TermsPage, { metadata as termsMetadata } from '../app/terms/page';
import PrivacyPage, { metadata as privacyMetadata } from '../app/privacy/page';
import { TERMS_VERSION, PRIVACY_VERSION, LEGAL_EFFECTIVE_DATE } from '@onebridge/shared/browser';
import { PublicFooter } from '../components/PublicFooter';
import { PublicHeader } from '../components/PublicHeader';

describe('P3: Terms of Service and Privacy Policy Pages', () => {
  describe('Terms of Service Page (/terms)', () => {
    it('renders heading, version string and effective date matching shared constants', () => {
      render(<TermsPage />);

      expect(screen.getByRole('heading', { level: 1, name: /terms of service/i })).toBeDefined();
      expect(screen.getByText(new RegExp(`version:?\\s*${TERMS_VERSION}`, 'i'))).toBeDefined();
      expect(screen.getByText(new RegExp(`effective:?\\s*${LEGAL_EFFECTIVE_DATE}`, 'i'))).toBeDefined();
    });

    it('contains core platform clauses (company ownership, custodian model, mandatory MFA, DPDP)', () => {
      render(<TermsPage />);

      // Company owns the identity and leads; employees are custodians
      expect(screen.getAllByText(/custodian/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/company owns/i).length).toBeGreaterThanOrEqual(1);

      // Mandatory MFA for owner/admin
      expect(screen.getAllByText(/multi-factor authentication/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/mandatory for owner and admin/i).length).toBeGreaterThanOrEqual(1);

      // GST and Razorpay billing
      expect(screen.getAllByText(/gst/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/razorpay/i).length).toBeGreaterThanOrEqual(1);

      // Grievance officer contact
      expect(screen.getAllByText(/grievance@onebridgecard.com/i).length).toBeGreaterThanOrEqual(1);

      // Cross-link to privacy
      const privacyLink = screen.getAllByRole('link', { name: /privacy policy/i });
      expect(privacyLink.length).toBeGreaterThanOrEqual(1);
      expect(privacyLink.some((l) => l.getAttribute('href') === '/privacy')).toBe(true);
    });

    it('has proper page metadata', () => {
      expect(termsMetadata.title).toContain('Terms of Service');
      expect(termsMetadata.description).toBeDefined();
    });
  });

  describe('Privacy Policy Page (/privacy)', () => {
    it('renders heading, version string and effective date matching shared constants', () => {
      render(<PrivacyPage />);

      expect(screen.getByRole('heading', { level: 1, name: /privacy policy/i })).toBeDefined();
      expect(screen.getByText(new RegExp(`version:?\\s*${PRIVACY_VERSION}`, 'i'))).toBeDefined();
      expect(screen.getByText(new RegExp(`effective:?\\s*${LEGAL_EFFECTIVE_DATE}`, 'i'))).toBeDefined();
    });

    it('contains statutory DPDP Act 2023 & IT Rules sections and security standards', () => {
      render(<PrivacyPage />);

      // Data Fiduciary
      expect(screen.getAllByText(/data fiduciary/i).length).toBeGreaterThanOrEqual(1);

      // Encryption standards (AES-256-GCM, tokens in memory/cookie, no PII in logs)
      expect(screen.getAllByText(/aes-256-gcm/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/httponly/i).length).toBeGreaterThanOrEqual(1);

      // Data Principal Rights under DPDP Act 2023
      expect(screen.getAllByText(/rights of data principals/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/grievance redressal/i).length).toBeGreaterThanOrEqual(1);

      // Grievance Officer statutory contact and timeline
      expect(screen.getAllByText(/grievance@onebridgecard.com/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/24 hours/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText(/15 days/i).length).toBeGreaterThanOrEqual(1);

      // Cross-link to terms
      const termsLink = screen.getAllByRole('link', { name: /terms of service/i });
      expect(termsLink.length).toBeGreaterThanOrEqual(1);
      expect(termsLink.some((l) => l.getAttribute('href') === '/terms')).toBe(true);
    });

    it('has proper page metadata', () => {
      expect(privacyMetadata.title).toContain('Privacy Policy');
      expect(privacyMetadata.description).toBeDefined();
    });
  });

  describe('PublicHeader and PublicFooter components', () => {
    it('renders header with OneBridge mark and search link', () => {
      render(<PublicHeader />);
      expect(screen.getByText(/onebridge grid/i)).toBeDefined();
      const searchLink = screen.getByRole('link', { name: /find companies/i });
      expect(searchLink.getAttribute('href')).toBe('/search');
    });

    it('renders footer with accessible links to terms, privacy, search and contact', () => {
      render(<PublicFooter />);
      const termsLink = screen.getByRole('link', { name: /terms of service/i });
      const privacyLink = screen.getByRole('link', { name: /privacy policy/i });
      const searchLink = screen.getByRole('link', { name: /find companies/i });
      const contactLink = screen.getByRole('link', { name: /contact us/i });

      expect(termsLink.getAttribute('href')).toBe('/terms');
      expect(privacyLink.getAttribute('href')).toBe('/privacy');
      expect(searchLink.getAttribute('href')).toBe('/search');
      expect(contactLink.getAttribute('href')).toBe('mailto:support@onebridgecard.com');
    });
  });

  describe('P5: Statutory Legal Entity Disclosures & Configuration', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it('renders configured legal entity name, CIN and registered address on /terms', () => {
      process.env.LEGAL_ENTITY_NAME = 'OneBridge Technologies Private Limited';
      process.env.LEGAL_CIN = 'U72900MH2026PTC987654';
      process.env.LEGAL_REGISTERED_ADDRESS = 'Floor 4, Cyber City, Magarpatta, Pune 411028, Maharashtra';

      render(<TermsPage />);
      expect(screen.getAllByText(/OneBridge Technologies Private Limited/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/U72900MH2026PTC987654/i)).toBeDefined();
      expect(screen.getAllByText(/Floor 4, Cyber City, Magarpatta, Pune 411028/i).length).toBeGreaterThanOrEqual(1);
    });

    it('renders configured Data Fiduciary name and Grievance Officer on /privacy', () => {
      process.env.LEGAL_ENTITY_NAME = 'OneBridge Technologies Private Limited';
      process.env.LEGAL_GRIEVANCE_NAME = 'Aditi Sharma';
      process.env.LEGAL_GRIEVANCE_EMAIL = 'aditi.grievance@onebridgecard.com';

      render(<PrivacyPage />);
      expect(screen.getAllByText(/OneBridge Technologies Private Limited/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/Aditi Sharma/i)).toBeDefined();
      expect(screen.getAllByText(/aditi.grievance@onebridgecard.com/i).length).toBeGreaterThanOrEqual(1);
    });
  });
});
