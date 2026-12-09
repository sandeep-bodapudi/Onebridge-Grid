import React from 'react';
import type { Metadata } from 'next';
import { TERMS_VERSION, LEGAL_EFFECTIVE_DATE, getLegalConfig } from '@onebridge/shared/browser';
import { PublicHeader } from '../../components/PublicHeader';
import { PublicFooter } from '../../components/PublicFooter';

export const metadata: Metadata = {
  title: 'Terms of Service | OneBridge Grid',
  description: 'Terms and conditions governing the use of the OneBridge Grid digital business identity platform.',
};

export default function TermsPage() {
  const legal = getLegalConfig();

  return (
    <div className="w-full min-h-screen flex flex-col bg-page text-ink dark:bg-surface dark:text-ink">
      <PublicHeader />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <header className="mb-10 pb-8 border-b border-sand-border dark:border-line">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sand/60 dark:bg-selected text-xs font-semibold text-muted dark:text-muted mb-4">
            <span>Version: {TERMS_VERSION}</span>
            <span aria-hidden="true">•</span>
            <span>Effective: {LEGAL_EFFECTIVE_DATE}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink dark:text-ink">
            Terms of Service
          </h1>
          <p className="mt-3 text-base text-muted dark:text-muted leading-relaxed max-w-2xl">
            These terms govern your access to and use of {legal.tradeName}, a digital business identity platform designed for Indian businesses.
          </p>
        </header>

        <article className="space-y-10 text-sm sm:text-base leading-relaxed text-muted dark:text-muted">
          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              1. Acceptance of Terms & Eligibility
            </h2>
            <p>
              By registering an account, creating a digital card, claiming an employee seat, or accessing the {legal.tradeName} platform operated by <strong>{legal.entityName}</strong> ({legal.cin ? `CIN: ${legal.cin}, ` : ''}registered office at {legal.registeredAddress}) (&ldquo;Platform&rdquo;, &ldquo;Company&rdquo;, or &ldquo;Service&rdquo;), you agree to be bound by these Terms of Service (&ldquo;Terms&rdquo;) and our{' '}
              <a href="/privacy" className="font-semibold underline underline-offset-2 hover:text-ink dark:hover:text-ink">
                Privacy Policy
              </a>
              .
            </p>
            <p>
              If you represent an entity or organization, you represent and warrant that you possess the requisite authority to bind that entity to these Terms. You must be at least 18 years of age to establish an account or operate as a cardholder on the Platform.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              2. Platform Architecture: Company Ownership and Custodian Model
            </h2>
            <p>
              OneBridge Grid operates under a strict principle: <strong>the company owns the identity, the cards, and the relationships; employees are custodians</strong>.
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Company Assets:</strong> All organization profiles, branches, departments, card assignments, digital card templates, immutable short links, QR codes, and captured leads remain the exclusive commercial property of the subscribing company.
              </li>
              <li>
                <strong>Custodian Role:</strong> Employees and cardholders serve as custodians of their assigned digital cards during their tenure.
              </li>
              <li>
                <strong>When someone leaves:</strong> When an employee departs or leaves the company, the company retains all captured leads, card analytics, contact history, and short links. The departing custodian retains only their personal public contact information and profile export.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              3. Accounts, Authentication & Mandatory Multi-Factor Authentication
            </h2>
            <p>
              You agree to maintain accurate, up-to-date business information and safeguard your credentials. Access tokens are kept strictly in ephemeral memory and rotating refresh tokens are securely stored.
            </p>
            <p>
              <strong>Mandatory for Owner and Admin roles:</strong> Multi-Factor Authentication (MFA) via Time-based One-Time Password (TOTP) is mandatory for Owner and Admin roles on Business plans and above. Accounts subject to mandatory MFA cannot access administrative tools until MFA is configured and verified.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              4. Digital Cards, Short Links, QR Codes & NFC
            </h2>
            <p>
              Short links generated by the Platform (such as <code>onebridgecard.com/r/...</code>) are <strong>immutable</strong>. While the destination target of a card may be updated or redirected by authorized administrators, the short code itself cannot be recycled or reassigned across unrelated entities.
            </p>
            <p>
              Physical NFC cards and printed QR codes must follow OneBridge print specifications. In the event a card chip is disabled, expired, or marked lost, the link immediately resolves to a neutral status page displaying no personal contact details.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              5. Leads, Share-backs & Visitor Privacy
            </h2>
            <p>
              When a visitor scans a QR code or taps an NFC card, they may choose to share contact details via the contact form or product enquiry forms. Each contact form records explicit consent, along with the timestamp and notice version.
            </p>
            <p>
              Companies agree to utilize visitor lead data exclusively for legitimate business communication and in strict accordance with the Digital Personal Data Protection Act 2023. Visitor phone numbers and emails are encrypted at rest.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              6. Subscriptions, Razorpay Billing & Indian GST
            </h2>
            <p>
              OneBridge Grid provides paid subscription plans (Starter, Business, and Enterprise). All transactions are processed through our payment gateway partner, <strong>Razorpay</strong>, in Indian Rupees (INR).
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>GST Invoicing:</strong> Subscriptions are subject to applicable Indian Goods and Services Tax (GST, currently 18%). Tax invoices with the subscriber&rsquo;s GSTIN are generated upon successful payment.
              </li>
              <li>
                <strong>Plan Limits & Read-Only State:</strong> If a company exceeds its card allowance, or if a subscription lapses, the account enters a read-only state. Existing public cards and short links remain active to prevent disruption, while administrative additions are paused until renewal.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              7. Acceptable Use Policy & Spam Protection
            </h2>
            <p>
              You agree not to misuse the Platform. Prohibited activities include:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Uploading fraudulent, misleading, defamatory, infringing, or unlawful content;</li>
              <li>Automated scraping or harvesting of public directories, contact numbers, or member profiles;</li>
              <li>Attempting to bypass rate limits, Turnstile challenges, or the separation between companies’ data;</li>
              <li>Transmitting unsolicited spam, deceptive solicitations, or malicious links.</li>
            </ul>
            <p>
              We reserve the right to suspend or terminate accounts that violate this Acceptable Use Policy.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              8. Intellectual Property & Customer Brand Kits
            </h2>
            <p>
              Customers retain full ownership of their pre-existing trademarks, logos, and business names uploaded to the Brand Kit. OneBridge Grid retains all proprietary rights, trademarks, patents, and copyrights in the underlying software, layout designs, and card templates.
            </p>
            <p>
              Custom brand palettes selected in the Brand Kit must comply with accessibility contrast thresholds (WCAG AA).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight text-ink dark:text-ink">
              9. Governing Law & Dispute Resolution
            </h2>
            <p>
              These Terms are governed by and construed in accordance with the laws of the Republic of India. Any dispute arising out of or in connection with these Terms or the Platform shall be subject to the exclusive jurisdiction of the competent courts in {legal.jurisdiction}. The registered entity operating the Service is {legal.entityName}, situated at {legal.registeredAddress}.
            </p>
          </section>

          <section className="space-y-3 rounded-2xl border border-sand-border dark:border-line bg-sand/20 dark:bg-selected p-5 sm:p-6">
            <h2 className="text-lg font-bold tracking-tight text-ink dark:text-ink">
              10. Grievance Redressal & Statutory Contact
            </h2>
            <p className="text-sm">
              In accordance with the Information Technology Act 2000, the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules 2021, and the Digital Personal Data Protection Act 2023, the details of the designated Grievance Officer are provided below:
            </p>
            <div className="mt-3 text-sm space-y-1 font-medium">
              <p><strong>Officer:</strong> {legal.grievanceOfficer.name} ({legal.grievanceOfficer.designation}), {legal.entityName}</p>
              <p><strong>Office Address:</strong> {legal.grievanceOfficer.address}</p>
              <p>
                <strong>Email:</strong>{' '}
                <a href={`mailto:${legal.grievanceOfficer.email}`} className="font-semibold underline underline-offset-2 hover:text-ink dark:hover:text-ink">
                  {legal.grievanceOfficer.email}
                </a>
              </p>
              <p><strong>Response Timeline:</strong> Grievance acknowledgments are issued within {legal.grievanceOfficer.acknowledgmentHours} hours; complete resolutions are provided within {legal.grievanceOfficer.resolutionDays} days.</p>
            </div>
          </section>
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
