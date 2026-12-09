import React from 'react';

export interface NeutralInactivePageProps {
  title?: string;
  message?: string;
  supportHint?: string;
}

/**
 * Public Neutral Inactive Page (AC-3).
 * Strictly contains NO personal data (no names, phone numbers, emails, or company details).
 * Uses Span design tokens: 10px panel corners, no arches, minimum 12px text.
 */
export const NeutralInactivePage: React.FC<NeutralInactivePageProps> = ({
  title = 'Card or link inactive',
  message = 'This OneBridge Grid card, link, or NFC chip is currently inactive, disabled, or not yet activated.',
  supportHint = 'Please contact the company or cardholder directly for assistance.',
}) => {
  return (
    <main className="min-h-screen bg-page text-ink flex flex-col items-center justify-center p-6 font-body">
      <div className="bg-surface border border-line rounded-panel p-8 max-w-md w-full shadow-overlay text-center">
        <div className="w-14 h-14 mx-auto mb-5 bg-selected rounded-control flex items-center justify-center text-muted">
          <svg
            className="w-7 h-7"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <h1 className="text-xl font-bold text-ink mb-3 tracking-tight">
          {title}
        </h1>

        <p className="text-sm text-muted leading-relaxed mb-5">
          {message}
        </p>

        <p className="text-xs text-muted leading-normal border-t border-line pt-4">
          {supportHint}
        </p>

        <div className="mt-6 text-xs text-muted font-bold">
          OneBridge Grid &bull; Digital Business Identity
        </div>
      </div>
    </main>
  );
};
