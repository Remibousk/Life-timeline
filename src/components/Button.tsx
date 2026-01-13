'use client';

import * as React from 'react';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'text'
  | 'text-subtle'
  | 'link'
  | 'danger';

export type ButtonSize = 'small' | 'medium' | 'large';

// Design "Type" axis: Button vs Icon Button
export type ButtonKind = 'button' | 'icon-button';

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /**
   * Maps to the Figma "Type" variant: `button` vs `icon-button`.
   * When `icon-button`, spacing and radius are adjusted for icon-only usage.
   */
  kind?: ButtonKind;
  /** Left icon */
  icon?: React.ReactNode;
  /** Right icon */
  iconRight?: React.ReactNode;
  /**
   * HTML button type (to avoid clashing with the design "Type" axis).
   * Defaults to `button`.
   */
  htmlType?: 'button' | 'submit' | 'reset';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = 'primary',
      size = 'medium',
      kind = 'button',
      icon,
      iconRight,
      htmlType = 'button',
      className = '',
      disabled,
      children,
      ...rest
    },
    ref,
  ) {
    const isIconKind = kind === 'icon-button';

    const baseClasses = [
      'inline-flex items-center justify-center gap-2 font-medium',
      'transition-colors select-none',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--theme-border-brand)]',
      'disabled:cursor-not-allowed disabled:opacity-60',
      isIconKind ? 'rounded-full' : 'rounded-2xl',
    ]
      .join(' ')
      .trim();

    const sizeClasses = getButtonSizeClasses(size, isIconKind);
    const variantClasses = getButtonVariantClasses(variant, disabled);

    return (
      <button
        ref={ref}
        type={htmlType}
        disabled={disabled}
        className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`.trim()}
        {...rest}
      >
        {icon && (
          <span className={children ? 'shrink-0' : ''} aria-hidden={!!children}>
            {icon}
          </span>
        )}

        {children && kind === 'button' && (
          <span className="truncate">{children}</span>
        )}

        {iconRight && kind === 'button' && (
          <span className="shrink-0" aria-hidden="true">
            {iconRight}
          </span>
        )}
      </button>
    );
  },
);

function getButtonSizeClasses(size: ButtonSize, isIconKind: boolean): string {
  if (isIconKind) {
    switch (size) {
      case 'small':
        return 'h-7 w-7 text-xs';
      case 'large':
        return 'h-10 w-10 text-sm';
      case 'medium':
      default:
        return 'h-9 w-9 text-sm';
    }
  }

  switch (size) {
    case 'small':
      return 'h-8 px-3 text-xs';
    case 'large':
      return 'h-10 px-5 text-sm';
    case 'medium':
    default:
      return 'h-9 px-4 text-sm';
  }
}

function getButtonVariantClasses(
  variant: ButtonVariant,
  disabled?: boolean,
): string {
  switch (variant) {
    case 'secondary':
      return disabled
        ? 'bg-[var(--theme-button-disabled)] text-[var(--theme-text-disabled)] border border-[var(--theme-border-disabled)]'
        : 'bg-[var(--theme-background-neutral-default)] text-[var(--theme-text-default)] border border-[var(--theme-border-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] active:bg-[var(--theme-background-neutral-pressed)]';

    case 'tertiary':
      return disabled
        ? 'bg-transparent text-[var(--theme-text-disabled)] border border-[var(--theme-border-disabled)]'
        : 'bg-transparent text-[var(--theme-text-default)] border border-[var(--theme-border-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] active:bg-[var(--theme-background-neutral-pressed)]';

    case 'text':
      return disabled
        ? 'bg-transparent text-[var(--theme-text-disabled)]'
        : 'bg-transparent text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] active:bg-[var(--theme-background-neutral-pressed)]';

    case 'text-subtle':
      return disabled
        ? 'bg-transparent text-[var(--theme-text-disabled)]'
        : 'bg-transparent text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)] active:bg-[var(--theme-background-neutral-pressed)]';

    case 'link':
      return disabled
        ? 'bg-transparent text-[var(--theme-text-disabled)] underline underline-offset-2'
        : 'bg-transparent text-[var(--theme-text-default)] underline underline-offset-2 hover:text-[var(--theme-text-high)] hover:bg-[var(--theme-background-neutral-hover)]';

    case 'danger':
      return disabled
        ? 'bg-[var(--theme-background-danger-default)] text-[var(--theme-text-disabled)]'
        : 'bg-[var(--theme-button-danger-default)] text-[var(--theme-text-white)] hover:bg-[var(--theme-button-danger-hover)] active:bg-[var(--theme-button-danger-pressed)]';

    case 'primary':
    default:
      return disabled
        ? 'bg-[var(--theme-button-disabled)] text-[var(--theme-text-disabled)]'
        : 'bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)] hover:bg-[var(--theme-button-brand-hover)] active:bg-[var(--theme-button-brand-pressed)]';
  }
}
