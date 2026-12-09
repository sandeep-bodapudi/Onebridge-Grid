import React from 'react';
import { cn } from './ActionButton';
import { Button } from './Button';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  /** Older name for `title`. */
  message?: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

/** Shown when a list has nothing yet. Says what the list is for and offers the next step. */
export const EmptyState: React.FC<EmptyStateProps> = ({ title, message, description, actionLabel, onAction, icon, className, ...props }) => {
  const displayTitle = title || message || 'Nothing here yet';
  return (
    <div
      className={cn('flex flex-col items-center justify-center p-8 text-center border border-dashed border-line-strong rounded-panel bg-surface', className)}
      {...props}
    >
      {icon ? (
        <div className="mb-4 text-muted">{icon}</div>
      ) : (
        <div className="w-10 h-10 mb-4 rounded-control bg-selected flex items-center justify-center text-muted font-bold" aria-hidden="true">
          —
        </div>
      )}
      <h3 className="font-body text-base font-bold text-ink">{displayTitle}</h3>
      {description && <p className="mt-1 text-sm text-muted max-w-sm">{description}</p>}
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="primary" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
