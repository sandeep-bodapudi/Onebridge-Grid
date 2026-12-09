import React from 'react';
import { cn } from './ActionButton';

/**
 * The top of every page: a title, one sentence saying what the page is for, and the one main action
 * (orange) on the right. Pass at most one primary Button in `actions`.
 */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, className }) => (
  <div className={cn('flex flex-col sm:flex-row sm:items-end justify-between gap-4', className)}>
    <div className="min-w-0">
      <h1 className="text-2xl md:text-[28px] md:leading-9 font-bold tracking-tight text-ink">{title}</h1>
      {subtitle ? <p className="text-sm text-muted mt-1 max-w-prose">{subtitle}</p> : null}
    </div>
    {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
  </div>
);
