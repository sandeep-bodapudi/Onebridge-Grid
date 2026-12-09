import React from 'react';
import { cn } from './ActionButton';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

/** A single-line text box. 44 px tall, with a clear edge and a visible focus ring. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ hasError = false, className, disabled, ...props }, ref) => {
  return (
    <input
      ref={ref}
      disabled={disabled}
      className={cn(
        'w-full min-h-[44px] px-3 font-body text-sm rounded-control transition-colors duration-150 bg-surface text-ink border border-line-strong placeholder:text-muted focus-visible:outline-none focus:border-ink focus:ring-2 focus:ring-ink/30 disabled:opacity-50 disabled:cursor-not-allowed',
        hasError ? 'border-status-lost-text focus:border-status-lost-text focus:ring-status-lost-text/30' : '',
        className
      )}
      {...props}
    />
  );
});

Input.displayName = 'Input';
