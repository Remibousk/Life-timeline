'use client';

import * as React from 'react';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  error?: string;
  hint?: string;
  size?: 'small' | 'medium' | 'large';
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  function Input(
    { label, error, hint, size = 'medium', className = '', id, ...rest },
    ref,
  ) {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hasError = Boolean(error);

    const sizeClasses = {
      small: 'h-8 px-3 text-xs',
      medium: 'h-10 px-4 text-sm',
      large: 'h-12 px-4 text-base',
    };

    const inputClasses = [
      'w-full rounded-xl',
      'bg-[var(--theme-background-input-default)]',
      'text-[var(--theme-text-default)]',
      'placeholder:text-[var(--theme-text-disabled)]',
      'border',
      hasError
        ? 'border-[var(--theme-border-danger)] focus:ring-[var(--theme-border-danger)]'
        : 'border-[var(--theme-border-neutral-default)] focus:border-[var(--theme-border-brand)] focus:ring-[var(--theme-border-brand)]',
      'hover:bg-[var(--theme-background-input-hover)]',
      'focus:outline-none focus:ring-2 focus:ring-offset-0',
      'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-[var(--theme-background-disabled)]',
      'transition-colors',
      sizeClasses[size],
      className,
    ].join(' ');

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="text-sm font-medium text-[var(--theme-text-default)]"
          >
            {label}
          </label>
        )}
        <input ref={ref} id={inputId} className={inputClasses} {...rest} />
        {(error || hint) && (
          <p
            className={`text-xs ${
              error
                ? 'text-[var(--theme-text-danger)]'
                : 'text-[var(--theme-text-low)]'
            }`}
          >
            {error || hint}
          </p>
        )}
      </div>
    );
  },
);
