import React from 'react';
import { Check } from 'lucide-react';
import { cn } from './ActionButton';

/**
 * The words people see. `new`, `contacted`, `won`, `lost` are lead states; `live`, `invited`, `left` are
 * card and team states; `verified` marks a checked company. The older names still work.
 */
export type StatusVariant =
  | 'new'
  | 'contacted'
  | 'won'
  | 'lost'
  | 'live'
  | 'invited'
  | 'left'
  | 'verified'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'published'
  | 'draft'
  | 'unassigned'
  | 'archived';

export interface StatusChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: StatusVariant;
  children?: React.ReactNode;
}

const defaultLabels: Record<StatusVariant, string> = {
  new: 'New',
  contacted: 'Contacted',
  won: 'Won',
  lost: 'Lost',
  live: 'Live',
  invited: 'Invited',
  left: 'Left',
  verified: 'Verified',
  success: 'Active',
  warning: 'Warning',
  error: 'Error',
  info: 'Information',
  published: 'Published',
  draft: 'Draft',
  unassigned: 'Unassigned',
  archived: 'Archived',
};

type Tone = 'new' | 'contacted' | 'won' | 'lost' | 'verified';
const toneOf: Record<StatusVariant, Tone> = {
  new: 'new',
  contacted: 'contacted',
  won: 'won',
  lost: 'lost',
  live: 'won',
  invited: 'new',
  left: 'contacted',
  verified: 'verified',
  success: 'won',
  published: 'won',
  warning: 'new',
  draft: 'new',
  error: 'lost',
  info: 'verified',
  unassigned: 'contacted',
  archived: 'contacted',
};

const toneClass: Record<Tone, string> = {
  new: 'bg-status-new-bg text-status-new-text',
  contacted: 'bg-status-contacted-bg text-status-contacted-text',
  won: 'bg-status-won-bg text-status-won-text',
  lost: 'bg-status-lost-bg text-status-lost-text',
  verified: 'bg-selected text-link',
};

/** A small label for a state. Always carries words (and a dot or tick), so colour is never the only signal. */
export const StatusChip: React.FC<StatusChipProps> = ({ status, children, className, ...props }) => {
  const content = children || defaultLabels[status];
  const tone = toneOf[status];
  return (
    <span
      role="status"
      data-status={status}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-control text-xs font-bold leading-none select-none',
        toneClass[tone],
        className
      )}
      {...props}
    >
      {tone === 'verified' ? (
        <Check className="w-3 h-3 shrink-0" strokeWidth={3} aria-hidden="true" />
      ) : (
        <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-current" aria-hidden="true" />
      )}
      <span>{content}</span>
    </span>
  );
};

/** The tick that marks a company or person as checked. Words and a tick, never colour alone. */
export const VerifiedBadge: React.FC<Omit<StatusChipProps, 'status'>> = (props) => <StatusChip status="verified" {...props} />;
