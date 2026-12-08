import React from 'react';

export function LoadError({ message, onRetry }: { message: string | null; onRetry: () => void }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-800 bg-red-950/40 p-4 text-sm text-red-200">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className="min-h-[44px] rounded-lg border border-red-700 px-4 font-semibold">
        Try again
      </button>
    </div>
  );
}
