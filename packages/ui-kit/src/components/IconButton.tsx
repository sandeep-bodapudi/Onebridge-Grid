import React from 'react';
import { cn } from './ActionButton';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: what the button does, for screen readers and the hover hint. */
  label: string;
  tooltip?: string;
  variant?: 'primary' | 'secondary' | 'quiet' | 'ghost';
  children: React.ReactNode;
}

/** An icon-only button: 44 px target, a name for screen readers, and a visible focus ring. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, tooltip, variant = 'quiet', className, children, ...props }, ref) => {
    const look = variant === 'ghost' ? 'quiet' : variant;
    return (
      <button
        ref={ref}
        aria-label={label}
        title={tooltip || label}
        className={cn(
          'inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2.5 rounded-control transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
          'disabled:opacity-50 disabled:cursor-not-allowed select-none',
          {
            'bg-action text-on-action hover:bg-action-hover': look === 'primary',
            'bg-surface text-ink border border-line-strong hover:bg-selected': look === 'secondary',
            'bg-transparent text-ink hover:bg-selected': look === 'quiet',
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
