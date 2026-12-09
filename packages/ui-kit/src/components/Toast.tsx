import React from 'react';
import { X } from 'lucide-react';
import { cn } from './ActionButton';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastProps {
  message: string;
  type?: ToastType;
  onDismiss?: () => void;
  className?: string;
}

/** A short message that appears after an action. A polite live region, so screen readers read it out. */
export const Toast: React.FC<ToastProps> = ({ message, type = 'info', onDismiss, className }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-between gap-3 px-4 py-3 rounded-control text-sm font-semibold shadow-overlay border',
        {
          'bg-surface text-ink border-line-strong': type === 'info',
          'bg-status-won-bg text-status-won-text border-status-won-text/30': type === 'success',
          'bg-status-new-bg text-status-new-text border-status-new-text/30': type === 'warning',
          'bg-status-lost-bg text-status-lost-text border-status-lost-text/30': type === 'error',
        },
        className
      )}
    >
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -my-2 -mr-3 text-current opacity-70 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
