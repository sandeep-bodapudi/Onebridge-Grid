import React from 'react';
import { cn } from './ActionButton';

/** `ghost` and `destructive` are the older names for `quiet` and `danger`; both still work. */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'ghost' | 'destructive';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  isFullWidth?: boolean;
  children: React.ReactNode;
}

/**
 * Button. Four looks: primary (the one orange main action on a page), secondary, quiet and danger.
 * Orange is a fill with dark text, never text. Every button is at least 44 px tall and shows a focus ring.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', isLoading = false, isFullWidth = false, disabled, className, children, ...props }, ref) => {
    const look = variant === 'ghost' ? 'quiet' : variant === 'destructive' ? 'danger' : variant;
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(
          'inline-flex items-center justify-center font-bold text-sm rounded-control px-4 py-2.5 min-h-[44px] transition-colors duration-150',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
          'disabled:opacity-50 disabled:cursor-not-allowed select-none',
          isFullWidth ? 'w-full' : '',
          {
            'bg-action text-on-action hover:bg-action-hover active:bg-action-pressed': look === 'primary',
            'bg-surface text-ink border border-line-strong hover:bg-selected active:bg-line': look === 'secondary',
            'bg-transparent text-ink hover:bg-selected active:bg-line': look === 'quiet',
            'bg-surface text-status-lost-text border border-status-lost-text/40 hover:bg-status-lost-bg': look === 'danger',
          },
          className
        )}
        {...props}
      >
        {isLoading ? (
          <span className="inline-flex items-center gap-2">
            <svg
              className="w-4 h-4 animate-spin motion-reduce:hidden"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
              <path d="M12 2a10 10 0 0 1 10 10" />
            </svg>
            <span>Loading...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
