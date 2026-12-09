import React from 'react';
import { cn } from './ActionButton';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

/** A multi-line text box that looks and behaves like Input. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ hasError = false, className, disabled, rows = 4, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      rows={rows}
      disabled={disabled}
      className={cn(
        'w-full min-h-[44px] px-3 font-body text-sm rounded-control transition-colors duration-150 bg-surface text-ink border border-line-strong placeholder:text-muted focus-visible:outline-none focus:border-ink focus:ring-2 focus:ring-ink/30 disabled:opacity-50 disabled:cursor-not-allowed py-2.5 leading-6',
        hasError ? 'border-status-lost-text focus:border-status-lost-text focus:ring-status-lost-text/30' : '',
        className
      )}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';
