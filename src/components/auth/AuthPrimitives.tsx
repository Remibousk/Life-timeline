'use client';

import * as React from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/Button';

/**
 * Geometric Life Timeline brand mark echoing horizontal timeline spans + today diamond.
 */
export function LifeTimelineLogo({ className = '' }: { className?: string }) {
  return (
    <div
      className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-default)] shadow-xs ${className}`}
      aria-hidden="true"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="2" y="3.5" width="9" height="2.75" rx="1.375" fill="var(--theme-button-brand-default)" />
        <rect x="5.5" y="7.75" width="10.5" height="2.75" rx="1.375" fill="var(--theme-event-color-blue)" opacity="0.85" />
        <rect x="2" y="12" width="6.5" height="2.75" rx="1.375" fill="var(--theme-event-color-green)" opacity="0.85" />
        <rect
          x="13.5"
          y="2.75"
          width="3.2"
          height="3.2"
          rx="0.6"
          transform="rotate(45 13.5 2.75)"
          fill="var(--theme-event-color-green)"
        />
      </svg>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export function GoogleAuthButton({
  onClick,
  loading = false,
  disabled = false,
  label = 'Continue with Google',
}: GoogleAuthButtonProps) {
  return (
    <Button
      htmlType="button"
      variant="secondary"
      size="large"
      onClick={onClick}
      disabled={disabled || loading}
      className="w-full"
      icon={
        loading ? (
          <Loader2 size={18} className="animate-spin text-[var(--theme-icon-low)]" />
        ) : (
          <GoogleIcon />
        )
      }
    >
      {loading ? 'Redirecting to Google...' : label}
    </Button>
  );
}

interface AuthAlertProps {
  variant: 'error' | 'success';
  message: string;
}

export function AuthAlert({ variant, message }: AuthAlertProps) {
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
        isError
          ? 'border-[var(--theme-border-danger)] bg-[var(--theme-background-danger-default)] text-[var(--theme-text-danger)]'
          : 'border-[var(--theme-border-success)] bg-[var(--theme-background-success-default)] text-[var(--theme-text-success)]'
      }`}
    >
      {isError ? (
        <AlertCircle
          size={16}
          className="mt-0.5 shrink-0 text-[var(--theme-icon-danger)]"
          aria-hidden="true"
        />
      ) : (
        <CheckCircle2
          size={16}
          className="mt-0.5 shrink-0 text-[var(--theme-icon-success)]"
          aria-hidden="true"
        />
      )}
      <p className="leading-snug">{message}</p>
    </div>
  );
}

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: string;
  labelRight?: React.ReactNode;
  error?: string;
  hint?: string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    { label, labelRight, error, hint, className = '', id, ...rest },
    ref
  ) {
    const [visible, setVisible] = React.useState(false);
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const hasError = Boolean(error);

    const inputClasses = [
      'w-full h-10 rounded-xl pl-4 pr-11 text-sm',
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
      className,
    ].join(' ');

    return (
      <div className="flex flex-col gap-1.5">
        {(label || labelRight) && (
          <div className="flex items-center justify-between gap-2">
            {label && (
              <label
                htmlFor={inputId}
                className="text-sm font-medium text-[var(--theme-text-default)]"
              >
                {label}
              </label>
            )}
            {labelRight}
          </div>
        )}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            aria-invalid={hasError || undefined}
            className={inputClasses}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[var(--theme-icon-low)] transition-colors hover:bg-[var(--theme-background-neutral-hover)] hover:text-[var(--theme-icon-default)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)]"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {(error || hint) && (
          <p
            className={`text-xs ${
              error ? 'text-[var(--theme-text-danger)]' : 'text-[var(--theme-text-low)]'
            }`}
          >
            {error || hint}
          </p>
        )}
      </div>
    );
  }
);

interface OtpCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  error?: string;
  label?: string;
}

export function OtpCodeInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error,
  label = 'Verification code',
}: OtpCodeInputProps) {
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const groupId = React.useId();
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');
  const hasError = Boolean(error);

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputRefs.current[clamped]?.focus();
    inputRefs.current[clamped]?.select();
  };

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onChange(next.join(''));
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < cleaned.length && index + i < length; i++) {
        next[index + i] = cleaned[i];
      }
      onChange(next.join('').slice(0, length));
      focusIndex(Math.min(index + cleaned.length, length - 1));
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next.join(''));
    if (index < length - 1) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault();
      const next = [...digits];
      next[index - 1] = '';
      onChange(next.join(''));
      focusIndex(index - 1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusIndex(Math.min(pasted.length, length - 1));
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={`${groupId}-0`}
        className="text-sm font-medium text-[var(--theme-text-default)]"
      >
        {label}
      </label>
      <div className="grid grid-cols-6 gap-2" role="group" aria-label={label}>
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            id={`${groupId}-${idx}`}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={length}
            value={digit}
            disabled={disabled}
            autoFocus={idx === 0}
            aria-label={`Digit ${idx + 1} of ${length}`}
            aria-invalid={hasError || undefined}
            onChange={(e) => handleDigitChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={`h-12 w-full rounded-xl border text-center font-mono text-lg font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60 ${
              hasError
                ? 'border-[var(--theme-border-danger)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-high)] focus:ring-[var(--theme-border-danger)]'
                : 'border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-high)] hover:bg-[var(--theme-background-input-hover)] focus:border-[var(--theme-border-brand)] focus:ring-[var(--theme-border-brand)]'
            }`}
          />
        ))}
      </div>
      {error && <p className="text-xs text-[var(--theme-text-danger)]">{error}</p>}
    </div>
  );
}

interface MagicLinkSentPanelProps {
  email: string;
  isExpired?: boolean;
  isResending?: boolean;
  resendCooldown: number;
  onResend: () => void;
  onBack: () => void;
  backLabel?: string;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

export function MagicLinkSentPanel({
  email,
  isExpired = false,
  isResending = false,
  resendCooldown,
  onResend,
  onBack,
  backLabel = 'Use a different email',
  secondaryAction,
}: MagicLinkSentPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] px-5 py-6 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--theme-border-brand)] bg-[var(--theme-background-brand-default)]">
          <Mail size={20} className="text-[var(--theme-icon-brand)]" aria-hidden="true" />
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-[var(--theme-text-high)]">{email}</p>
          <p className="text-xs leading-relaxed text-[var(--theme-text-low)]">
            Click the magic link in your email to continue. This page will update automatically.
          </p>
        </div>

        {!isExpired && (
          <div
            className="mt-1 inline-flex items-center gap-2 rounded-full border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-default)] px-3 py-1 text-xs text-[var(--theme-text-low)]"
            role="status"
            aria-live="polite"
          >
            <Loader2 size={12} className="animate-spin text-[var(--theme-icon-brand)]" />
            <span>Waiting for verification</span>
          </div>
        )}
      </div>

      <Button
        htmlType="button"
        variant={isExpired ? 'primary' : 'secondary'}
        size="large"
        onClick={onResend}
        disabled={resendCooldown > 0 || isResending}
        className="w-full"
        icon={isResending ? <Loader2 size={16} className="animate-spin" /> : undefined}
      >
        {isResending
          ? 'Sending new link...'
          : resendCooldown > 0
            ? `Resend link in ${resendCooldown}s`
            : 'Resend magic link'}
      </Button>

      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-low)] transition-colors hover:text-[var(--theme-text-default)]"
        >
          <ArrowLeft size={13} />
          {backLabel}
        </button>

        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="font-medium text-[var(--theme-text-brand)] transition-opacity hover:underline hover:opacity-90"
          >
            {secondaryAction.label}
          </button>
        )}
      </div>
    </div>
  );
}
