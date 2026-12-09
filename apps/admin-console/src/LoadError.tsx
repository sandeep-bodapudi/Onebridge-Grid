import React from 'react';

export function LoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-status-lost-bg p-4 text-sm text-status-lost-text">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className="min-h-[44px] rounded-lg border border-line-strong px-4 font-semibold">
        Try again
      </button>
    </div>
  );
}
