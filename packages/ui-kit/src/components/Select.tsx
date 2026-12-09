import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from './ActionButton';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  hasError?: boolean;
}

/** A drop-down list. 44 px tall, same edge and focus ring as Input. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ options, hasError = false, className, disabled, ...props }, ref) => {
  return (
    <div className="relative w-full">
      <select
        ref={ref}
        disabled={disabled}
        className={cn(
          'w-full min-h-[44px] pl-3 pr-10 font-body text-sm rounded-control appearance-none transition-colors duration-150 cursor-pointer',
          'bg-surface text-ink border border-line-strong',
          'focus-visible:outline-none focus:border-ink focus:ring-2 focus:ring-ink/30',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          hasError ? 'border-status-lost-text focus:border-status-lost-text focus:ring-status-lost-text/30' : '',
          className
        )}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-muted">
        <ChevronDown className="w-4 h-4" aria-hidden="true" />
      </div>
    </div>
  );
});

Select.displayName = 'Select';
