import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from './ActionButton';

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  validate?: (value: string) => string | undefined;
  children: (props: {
    id: string;
    hasError: boolean;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
    onBlur?: React.FocusEventHandler<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
    onChange?: React.ChangeEventHandler<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>;
  }) => React.ReactNode;
}

/**
 * FormField: Accessible form wrapper with label, hint, and error message.
 * Adheres to: validates on blur, clears error on edit.
 */
export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  hint,
  error: externalError,
  required = false,
  className,
  validate,
  children,
}) => {
  const [internalError, setInternalError] = useState<string | undefined>();
  const activeError = externalError || internalError;

  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = activeError ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  const handleBlur: React.FocusEventHandler<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = (e) => {
    if (validate) {
      const err = validate(e.target.value);
      setInternalError(err);
    }
  };

  const handleChange: React.ChangeEventHandler<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = () => {
    if (internalError) {
      setInternalError(undefined); // Clears on edit
    }
  };

  return (
    <div className={cn('flex flex-col gap-1.5 w-full', className)}>
      <div className="flex justify-between items-center">
        <label
          htmlFor={id}
          className="font-body text-sm font-semibold text-ink"
        >
          {label} {required && <span className="text-muted" aria-hidden="true">(required)</span>}
        </label>
      </div>

      {children({
        id,
        hasError: Boolean(activeError),
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(activeError),
        onBlur: handleBlur,
        onChange: handleChange,
      })}

      {activeError ? (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm font-semibold text-status-lost-text mt-0.5">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{activeError}</span>
        </p>
      ) : hint ? (
        <p id={hintId} className="text-sm text-muted mt-0.5">
          {hint}
        </p>
      ) : null}
    </div>
  );
};
