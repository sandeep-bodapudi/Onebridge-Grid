import React from 'react';
import type { Metadata } from 'next';
import { PRIVACY_VERSION, LEGAL_EFFECTIVE_DATE, getLegalConfig } from '@onebridge/shared/browser';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy | OneBridge Grid',
  description: 'Privacy policy and personal data protection notice under the Digital Personal Data Protection Act 2023.',
};

export default function PrivacyPage() {
  const legal = getLegalConfig();

  return (
    <div className="w-full min-h-screen flex flex-col bg-warm-paper text-charcoal dark:bg-charcoal-deep dark:text-warm-paper">
      <PublicHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <header className="mb-10 pb-8 border-b border-sand-border dark:border-white/10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand/60 dark:bg-white/10 text-xs font-semibold text-charcoal/80 dark:text-warm-paper/80 mb-4">
            <span>Version: {PRIVACY_VERSION}</span>
            <span aria-hidden="true">•</span>
            <span>Effective: {LEGAL_EFFECTIVE_DATE}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-charcoal dark:text-warm-paper">
            Privacy Policy
          </h1>
          <p className="mt-3 text-base text-charcoal/70 dark:text-warm-paper/70 leading-relaxed max-w-2xl">
            This Privacy Policy explains how {legal.tradeName} collects, processes, protects, and handles personal data in accordance with the Digital Personal Data Protection Act 2023 (DPDP Act) and applicable Indian information technology regulations.
          </p>
        </header>

        <article className="space-y-10 text-sm sm:text-base leading-relaxed text-charcoal/90 dark:text-warm-paper/90">
          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              1. Scope & Data Fiduciary Details
            </h2>
            <p>
              Under the DPDP Act 2023, <strong>{legal.entityName}</strong> (operating {legal.tradeName}) acts as the <strong>Data Fiduciary</strong> regarding user account data, authentication records, and direct platform subscriptions, with its registered office situated at {legal.registeredAddress}. When tenant businesses utilize the Platform to host organization directories, issue employee cards, and collect visitor leads, {legal.entityName} processes such data as a Data Processor on behalf of the subscriber company.
            </p>
            <p>
              Please read this notice alongside our{' '}
              <a href="/terms" className="font-semibold underline underline-offset-2 hover:text-[#A04E08] dark:hover:text-bridge-orange">
                Terms of Service
              </a>
              .
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              2. Categories of Personal Data Collected
            </h2>
            <p>We process only the personal data necessary to provide verified digital business cards and business identity services:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Account Holders & Seat Custodians:</strong> Name, professional email address, phone number, job title, department, company business ID, password hash, and authentication device identifiers.
              </li>
              <li>
                <strong>Card Visitors & Leads:</strong> When a visitor voluntarily submits details through a digital card share-back or enquiry form, we collect their name and phone number (required), along with optional email, company affiliation, and notes.
              </li>
              <li>
                <strong>Technical & Security Metadata:</strong> Ephemeral IP addresses (for rate-limiting and fraud prevention), user agent headers, and cryptographic audit records.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              3. Purpose of Processing & Lawful Basis
            </h2>
            <p>
              Personal data is collected and processed exclusively for specified, lawful business purposes:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Facilitating instant contact exchange and verified digital credential sharing;</li>
              <li>Generating company-owned sales leads with the visitor&rsquo;s affirmative consent;</li>
              <li>Enforcing security requirements, such as mandatory Multi-Factor Authentication (MFA);</li>
              <li>Generating statutory GST-compliant invoices for paid subscriptions.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              4. Notice and Consent Mechanisms
            </h2>
            <p>
              Consent is requested explicitly prior to the processing of personal data. Every visitor share-back, employee seat claim, and account registration records the affirmative consent status, the exact timestamp, and the document version accepted. Data Principals maintain the right to withdraw consent at any time.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              5. Data Security Standards & Cryptographic Protections
            </h2>
            <p>
              We implement comprehensive technical and organizational safeguards:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Encryption at Rest:</strong> Sensitive visitor phone numbers and email addresses are encrypted at rest using <strong>AES-256-GCM</strong> encryption.
              </li>
              <li>
                <strong>Ephemeral Token Storage:</strong> Short-lived access tokens exist only in client memory. Refresh tokens are restricted to <code>httpOnly</code>, <code>Secure</code>, and <code>SameSite</code> cookies. Tokens and lead data are never written to unencrypted local storage.
              </li>
              <li>
                <strong>Offline Protection:</strong> Offline lead queues stored on mobile PWA devices are secured with non-extractable WebCrypto cryptographic keys.
              </li>
              <li>
                <strong>Privacy in Telemetry:</strong> No personal data, email addresses, or phone numbers are ever logged to application logs, push payloads, or analytics event strings.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              6. Data Retention & Employee Offboarding Continuity
            </h2>
            <p>
              Company seats and relationships belong to the enterprise. When an employee custodian departs:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                All collected leads, saved-contact history, and card analytics remain securely retained by the company;
              </li>
              <li>
                The departing individual retains only their own public card details and personal data export;
              </li>
              <li>
                Student identity verification images submitted for student plans are stored in an isolated, encrypted bucket accessible only for ops verification and are permanently purged 30 days after the decision.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              7. Third-Party Sub-processors
            </h2>
            <p>
              We engage select, compliant third-party infrastructure providers subject to strict confidentiality and security covenants:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Razorpay:</strong> Payment processing and subscription management (PCI-DSS Level 1 compliant);</li>
              <li><strong>MSG91:</strong> Transactional SMS and DLT-registered OTP delivery in India;</li>
              <li><strong>Cloudflare:</strong> Edge security, DDoS mitigation, and immutable short-link routing;</li>
              <li><strong>Transactional SMTP:</strong> Transactional system emails (SPF, DKIM, and DMARC authenticated).</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-charcoal dark:text-warm-paper">
              8. Rights of Data Principals (DPDP Act 2023)
            </h2>
            <p>
              As a Data Principal under Indian law, you have specific enforceable rights:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Right to Access:</strong> You may request a summary of personal data being processed and the processing activities undertaken;</li>
              <li><strong>Right to Correction & Completion:</strong> You may correct inaccurate or misleading personal data and complete incomplete information;</li>
              <li><strong>Right to Erasure:</strong> You may request deletion of personal data that is no longer necessary for the purpose for which it was processed, subject to statutory retention obligations;</li>
              <li><strong>Right of Grievance Redressal:</strong> You have the right to accessible grievance redressal provided by the Data Fiduciary;</li>
              <li><strong>Right to Nominate:</strong> You may designate a nominee to exercise your rights in the event of death or incapacity.</li>
            </ul>
          </section>

          <section className="space-y-3 rounded-2xl border border-sand-border dark:border-white/10 bg-sand/20 dark:bg-white/[0.03] p-5 sm:p-6">
            <h2 className="text-lg font-bold tracking-tight text-charcoal dark:text-warm-paper">
              9. Grievance Officer & Statutory Redressal Mechanism
            </h2>
            <p className="text-sm">
              If you have any questions, concerns, or grievances regarding the processing of your personal data under the DPDP Act 2023 or the Information Technology Rules 2021, you may reach our designated Grievance Officer:
            </p>
            <div className="mt-3 text-sm space-y-1 font-medium">
              <p><strong>Officer:</strong> {legal.grievanceOfficer.name} ({legal.grievanceOfficer.designation}), {legal.entityName}</p>
              <p><strong>Physical Address:</strong> {legal.grievanceOfficer.address}</p>
              <p>
                <strong>Email:</strong>{' '}
                <a href={`mailto:${legal.grievanceOfficer.email}`} className="font-semibold underline underline-offset-2 hover:text-[#A04E08] dark:hover:text-bridge-orange">
                  {legal.grievanceOfficer.email}
                </a>
              </p>
              <p>
                <strong>Nodal Officer:</strong>{' '}
                <a href={`mailto:${legal.nodalEmail}`} className="font-semibold underline underline-offset-2 hover:text-[#A04E08] dark:hover:text-bridge-orange">
                  {legal.nodalEmail}
                </a>
              </p>
              <p><strong>Statutory Redressal Timelines:</strong> In compliance with the Information Technology Rules 2021 and the DPDP Act 2023, every grievance is acknowledged within <strong>{legal.grievanceOfficer.acknowledgmentHours} hours</strong> of receipt and resolved within <strong>{legal.grievanceOfficer.resolutionDays} days</strong>.</p>
            </div>
          </section>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
