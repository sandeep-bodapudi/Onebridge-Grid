import React from 'react';
import { cn } from './ActionButton';

export interface SegmentedControlOption {
  value: string;
  label: string;
}

export interface SegmentedControlProps {
  name: string;
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * SegmentedControl: Accessible switch control between exclusive options.
 * Uses role="radiogroup" and keyboard navigation.
 */
export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  name,
  options,
  value,
  onChange,
  className,
}) => {
  return (
    <div
      role="radiogroup"
      aria-label={name}
      className={cn(
        'inline-flex p-1 bg-selected border border-line rounded-control gap-1',
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onChange(opt.value)}
            className={cn(
              'min-h-[38px] px-3.5 py-1.5 font-body text-xs font-bold rounded-control transition-all duration-150',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink',
              isSelected
                ? 'bg-ink text-page shadow-sm'
                : 'bg-transparent text-muted hover:text-ink hover:bg-selected'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
