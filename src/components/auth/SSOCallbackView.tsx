'use client';

import { AuthenticateWithRedirectCallback } from '@clerk/nextjs';
import { Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';

interface SSOCallbackViewProps {
  mode: 'login' | 'signup';
}

export function SSOCallbackView({ mode }: SSOCallbackViewProps) {
  return (
    <AuthShell
      title={mode === 'login' ? 'Signing you in' : 'Setting up your account'}
      subtitle="Completing your Google authentication. You will be redirected automatically."
    >
      <div
        className="flex flex-col items-center justify-center gap-4 py-6"
        role="status"
        aria-live="polite"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded border border-subtle bg-surface">
          <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" />
        </div>
        <p className="text-xs text-secondary">
          Verifying credentials...
        </p>
        <div id="clerk-captcha" className="empty:hidden" />
        <AuthenticateWithRedirectCallback
          signInUrl="/login"
          signUpUrl="/signup"
          signInFallbackRedirectUrl="/"
          signUpFallbackRedirectUrl="/"
        />
      </div>
    </AuthShell>
  );
}
