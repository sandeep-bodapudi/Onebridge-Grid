import React from 'react';

/** Public header for non-card public pages (terms, privacy, search). */
export function PublicHeader() {
  return (
    <header className="w-full border-b border-sand-border/60 bg-warm-paper/80 backdrop-blur-md dark:border-white/10 dark:bg-charcoal-deep/80 sticky top-0 z-20">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
        <a href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-charcoal dark:text-warm-paper min-h-[44px]">
          <span aria-hidden="true" className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-bridge-orange shrink-0">
            <span className="flex items-center w-[18px]">
              <span className="w-1 h-1 bg-[#241A10]" />
              <span className="flex-1 h-[2px] bg-[#241A10]" />
              <span className="w-1 h-1 bg-[#241A10]" />
            </span>
          </span>
          <span className="text-base font-extrabold">OneBridge Grid</span>
        </a>
        <nav aria-label="Public header navigation" className="flex items-center gap-1 sm:gap-2">
          <a
            href="/search"
            className="inline-flex min-h-[44px] items-center px-3 py-2 text-sm font-semibold text-charcoal/80 hover:text-charcoal dark:text-warm-paper/80 dark:hover:text-warm-paper rounded-control hover:bg-sand/40 dark:hover:bg-white/5 transition-colors"
          >
            Find companies
          </a>
        </nav>
      </div>
    </header>
  );
}
