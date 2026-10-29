import React from 'react';

/** Reusable public footer for terms, privacy and informational pages. */
export function PublicFooter() {
  return (
    <footer className="w-full border-t border-sand-border/80 bg-sand/30 dark:border-white/10 dark:bg-charcoal text-sm text-charcoal/70 dark:text-warm-paper/70 mt-auto">
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 font-bold text-charcoal dark:text-warm-paper">
            <span aria-hidden="true" className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-bridge-orange shrink-0">
              <span className="flex items-center w-[14px]">
                <span className="w-0.5 h-0.5 bg-[#241A10]" />
                <span className="flex-1 h-[1.5px] bg-[#241A10]" />
                <span className="w-0.5 h-0.5 bg-[#241A10]" />
              </span>
            </span>
            <span>OneBridge Grid</span>
          </div>
          <p className="text-xs text-charcoal/60 dark:text-warm-paper/50">
            Digital business cards that belong to your company.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-1 sm:gap-2">
          <a
            href="/search"
            className="flex min-h-[44px] items-center px-2.5 py-1.5 hover:text-charcoal dark:hover:text-warm-paper rounded-control hover:bg-sand/40 dark:hover:bg-white/5 transition-colors"
          >
            Find companies
          </a>
          <a
            href="/terms"
            className="flex min-h-[44px] items-center px-2.5 py-1.5 hover:text-charcoal dark:hover:text-warm-paper rounded-control hover:bg-sand/40 dark:hover:bg-white/5 transition-colors"
          >
            Terms of Service
          </a>
          <a
            href="/privacy"
            className="flex min-h-[44px] items-center px-2.5 py-1.5 hover:text-charcoal dark:hover:text-warm-paper rounded-control hover:bg-sand/40 dark:hover:bg-white/5 transition-colors"
          >
            Privacy Policy
          </a>
          <a
            href="mailto:support@onebridgecard.com"
            className="flex min-h-[44px] items-center px-2.5 py-1.5 hover:text-charcoal dark:hover:text-warm-paper rounded-control hover:bg-sand/40 dark:hover:bg-white/5 transition-colors"
          >
            Contact us
          </a>
        </nav>
      </div>
    </footer>
  );
}
