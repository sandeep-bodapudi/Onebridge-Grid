import React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from './ActionButton';
import { Button } from './Button';

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  /** What went wrong, in plain words. */
  title?: string;
  /** What the person can do about it. */
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}

/** Shown when something failed to load. Never blames the person; always says what to do next. */
export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'We could not load this',
  description = 'Check your connection and try again.',
  retryLabel = 'Try again',
  onRetry,
  className,
  ...props
}) => (
  <div
    role="alert"
    className={cn('flex flex-col items-center justify-center p-8 text-center border border-status-lost-text/30 rounded-panel bg-status-lost-bg', className)}
    {...props}
  >
    <AlertCircle className="w-8 h-8 mb-3 text-status-lost-text" aria-hidden="true" />
    <h3 className="font-body text-base font-bold text-status-lost-text">{title}</h3>
    {description && <p className="mt-1 text-sm text-ink max-w-sm">{description}</p>}
    {onRetry && (
      <div className="mt-4">
        <Button variant="secondary" onClick={onRetry}>
          {retryLabel}
        </Button>
      </div>
    )}
  </div>
);
