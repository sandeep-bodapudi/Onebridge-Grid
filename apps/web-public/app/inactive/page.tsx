import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Card Inactive | OneBridge Grid',
  description: 'This business card has been deactivated. No personal information is displayed.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function InactiveCardPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
      <div className="w-16 h-16 rounded-full bg-sand-200 dark:bg-charcoal-light flex items-center justify-center mb-6">
        <svg
          className="w-8 h-8 text-charcoal-muted dark:text-sand-300"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
          />
        </svg>
      </div>

      <h1 className="text-2xl font-bold font-heading text-charcoal dark:text-warm-paper mb-3">
        Card Inactive
      </h1>

      <p className="text-base text-charcoal-muted dark:text-sand-300 mb-6 leading-relaxed">
        This digital business card has been deactivated. For privacy and security, no personal details or contact information are displayed.
      </p>

      <div className="bg-sand-100 dark:bg-charcoal-surface rounded-xl p-4 text-xs text-charcoal-muted dark:text-sand-400 mb-8 border border-sand-200 dark:border-charcoal-light">
        If you are the cardholder and believe this card was deactivated in error, please contact your organisation&apos;s administrator.
      </div>

      <Link
        href="/"
        className="inline-flex items-center justify-center px-6 py-3 min-h-[44px] rounded-lg bg-charcoal text-warm-paper hover:bg-charcoal-light dark:bg-sand-200 dark:text-charcoal dark:hover:bg-sand-300 font-medium text-sm transition-colors"
      >
        Return to Home
      </Link>
    </main>
  );
}
