'use client';

import * as React from 'react';
import Link from 'next/link';
import { Moon, Monitor, Sun } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { LifeTimelineLogo } from '@/components/auth/AuthPrimitives';

type ThemeOption = 'light' | 'dark' | 'system';

const THEME_OPTIONS: { value: ThemeOption; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light theme', icon: <Sun size={14} /> },
  { value: 'dark', label: 'Dark theme', icon: <Moon size={14} /> },
  { value: 'system', label: 'System theme', icon: <Monitor size={14} /> },
];

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Shared centered layout for Life Timeline authentication pages.
 * Renders form elements directly on the app canvas with no card chrome.
 */
export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const { theme, setTheme } = useTheme();

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[var(--theme-elevation-default)] text-[var(--theme-text-default)]">
      {/* Subtle brand glow */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute left-1/2 top-0 h-[360px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-50"
          style={{
            background:
              'radial-gradient(circle, var(--theme-event-color-purple-20) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-10 flex w-full items-center justify-between px-6 py-5 sm:px-8">
        <Link
          href="/login"
          className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-elevation-default)]"
        >
          <LifeTimelineLogo />
          <span className="text-sm font-semibold tracking-tight text-[var(--theme-text-high)]">
            Life Timeline
          </span>
        </Link>

        <div
          role="radiogroup"
          aria-label="Color theme"
          className="inline-flex items-center gap-0.5 rounded-[10px] border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] p-1"
        >
          {THEME_OPTIONS.map((option) => {
            const isSelected = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={option.label}
                title={option.label}
                onClick={() => setTheme(option.value)}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)] ${
                  isSelected
                    ? 'bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-icon-brand)]'
                    : 'text-[var(--theme-icon-low)] hover:bg-[var(--theme-background-neutral-hover)] hover:text-[var(--theme-icon-default)]'
                }`}
              >
                {option.icon}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Centered Content directly on the background */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 pb-16 pt-2 sm:px-6">
        <div className="w-full max-w-[360px]">
          <div className="mb-7 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--theme-text-high)]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--theme-text-low)]">
                {subtitle}
              </p>
            )}
          </div>

          {children}

          {footer && (
            <div className="mt-7 text-center text-sm text-[var(--theme-text-low)]">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
