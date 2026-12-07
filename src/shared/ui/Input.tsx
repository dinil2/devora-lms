import React, { useId } from 'react';
import clsx from 'clsx';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, className, id, ...rest }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={clsx(
            'w-full min-h-[44px] px-3.5 py-2.5 rounded-control bg-surface border text-base text-ink placeholder:text-muted/75 transition-colors',
            error
              ? 'border-terracotta focus:border-terracotta'
              : 'border-hairline focus:border-tea',
            className
          )}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        {error ? (
          <p className="text-sm text-terracotta" role="alert">
            {error}
          </p>
        ) : (
          helperText && <p className="text-xs text-muted leading-relaxed">{helperText}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, helperText, error, className, id, ...rest }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={clsx(
            'w-full min-h-[96px] px-3.5 py-2.5 rounded-control bg-surface border text-base text-ink placeholder:text-muted/75 transition-colors',
            error
              ? 'border-terracotta focus:border-terracotta'
              : 'border-hairline focus:border-tea',
            className
          )}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        {error ? (
          <p className="text-sm text-terracotta" role="alert">
            {error}
          </p>
        ) : (
          helperText && <p className="text-xs text-muted leading-relaxed">{helperText}</p>
        )}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, helperText, error, className, id, children, ...rest }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-ink">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          className={clsx(
            'w-full min-h-[44px] px-3.5 py-2.5 rounded-control bg-surface border text-base text-ink transition-colors',
            error
              ? 'border-terracotta focus:border-terracotta'
              : 'border-hairline focus:border-tea',
            className
          )}
          aria-invalid={Boolean(error)}
          {...rest}
        >
          {children}
        </select>
        {error ? (
          <p className="text-sm text-terracotta" role="alert">
            {error}
          </p>
        ) : (
          helperText && <p className="text-xs text-muted leading-relaxed">{helperText}</p>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';
