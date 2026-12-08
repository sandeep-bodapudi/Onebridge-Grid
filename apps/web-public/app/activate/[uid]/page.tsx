import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

interface PageProps {
  params: Promise<{
    uid: string;
  }>;
}

export const metadata: Metadata = {
  title: 'Activate Business Card | OneBridge Grid',
  description: 'Activate and claim your OneBridge verified digital business card.',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ActivateCardPage({ params }: PageProps) {
  const { uid } = await params;

  return (
    <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
      <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-950/40 flex items-center justify-center mb-6">
        <svg
          className="w-8 h-8 text-[#A04E08] dark:text-amber-400"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
          />
        </svg>
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sand-200 dark:bg-charcoal-light text-xs font-mono text-charcoal-muted dark:text-sand-300 mb-4">
        <span>UID:</span>
        <span className="font-semibold text-charcoal dark:text-warm-paper tracking-wider">{uid}</span>
      </div>

      <h1 className="text-2xl font-bold font-heading text-charcoal dark:text-warm-paper mb-3">
        Activate Your OneBridge Business Card
      </h1>

      <p className="text-base text-charcoal-muted dark:text-sand-300 mb-6 leading-relaxed">
        This NFC card has been manufactured and is ready to be linked to your OneBridge digital business card profile.
      </p>

      <div className="bg-sand-100 dark:bg-charcoal-surface rounded-xl p-5 text-left mb-8 border border-sand-200 dark:border-charcoal-light w-full">
        <h2 className="text-sm font-semibold text-charcoal dark:text-warm-paper mb-2">
          How to activate
        </h2>
        <ol className="text-xs text-charcoal-muted dark:text-sand-400 space-y-2 list-decimal list-inside leading-relaxed">
          <li>Log in to your OneBridge account or register your corporate seat.</li>
          <li>Select the digital business card you want to pair with this card.</li>
          <li>Confirm activation. Instant tap and scan will be enabled immediately.</li>
        </ol>
      </div>

      <div className="w-full space-y-3">
        <a
          href={`https://app.onebridge.in/activate?uid=${encodeURIComponent(uid)}`}
          className="w-full inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-lg bg-[#F37021] text-[#131213] font-semibold text-sm hover:brightness-105 active:scale-[0.98] transition-all shadow-sm"
        >
          Log In to Claim &amp; Activate Card
        </a>

        <Link
          href="/"
          className="w-full inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-lg border border-sand-300 dark:border-charcoal-light text-charcoal dark:text-sand-200 hover:bg-sand-100 dark:hover:bg-charcoal-light text-sm font-medium transition-colors"
        >
          Return to Home
        </Link>
      </div>

      <p className="mt-8 text-xs text-charcoal-muted/70 dark:text-sand-400/60 leading-relaxed max-w-sm">
        For privacy and security, no employee personal data or contact details are displayed until claimed by an authorised seat holder.
      </p>
    </main>
  );
}
