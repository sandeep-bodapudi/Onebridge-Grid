import React from 'react';
import { cn } from './ActionButton';

export interface TabItem {
  id: string;
  label: string;
  /** A count shown beside the label, for example 12 new leads. */
  badge?: number | string;
  ariaControls?: string;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (tabId: string) => void;
  ariaControlsPrefix?: string;
  className?: string;
}

/** Tabs shown as filter chips with counts. The chosen one is filled; the others have an edge. */
export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, ariaControlsPrefix, className }) => {
  return (
    <div role="tablist" className={cn('flex flex-wrap items-center gap-2', className)}>
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const ariaControls = tab.ariaControls || (ariaControlsPrefix ? `${ariaControlsPrefix}-${tab.id}` : undefined);
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={ariaControls}
            id={`tab-${tab.id}`}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full border font-body text-sm font-semibold transition-colors duration-150',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isActive ? 'bg-ink text-page border-ink' : 'bg-surface text-ink border-line-strong hover:bg-selected'
            )}
          >
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className={cn('px-1.5 text-xs font-bold tabular-nums rounded-full', isActive ? 'bg-page/20 text-page' : 'bg-selected text-ink')}>{tab.badge}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};
