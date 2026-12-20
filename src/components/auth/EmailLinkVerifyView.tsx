'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import { EmailLinkErrorCodeStatus, isEmailLinkError } from '@clerk/nextjs/errors';
import { CheckCircle2, Loader2, MailX } from 'lucide-react';
import { Button } from '@remos/ui';
import { AuthShell } from '@/components/auth/AuthShell';
import { AuthAlert } from '@/components/auth/AuthPrimitives';
import { buildAuthLink, getSafeRedirectUrl } from '@/components/auth/authUtils';

type VerifyStatus = 'loading' | 'verified_other_device' | 'expired' | 'failed';

interface EmailLinkVerifyViewProps {
  mode: 'login' | 'signup';
}

export function EmailLinkVerifyView({ mode }: EmailLinkVerifyViewProps) {
  const clerk = useClerk();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawRedirectUrl = searchParams.get('redirect_url');
  const safeRedirectUrl = getSafeRedirectUrl(rawRedirectUrl, '/');
  const fallbackRoute = mode === 'login' ? '/login' : '/signup';
  const retryHref = buildAuthLink(fallbackRoute, rawRedirectUrl);

  const [status, setStatus] = React.useState<VerifyStatus>('loading');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const hasVerifiedRef = React.useRef(false);

  React.useEffect(() => {
    if (!clerk.loaded || hasVerifiedRef.current) return;
    hasVerifiedRef.current = true;

    async function verify() {
      try {
        await clerk.handleEmailLinkVerification(
          {
            redirectUrl: `${window.location.origin}${retryHref}`,
            redirectUrlComplete: `${window.location.origin}${safeRedirectUrl}`,
          },
          async (to) => {
            router.replace(to);
          }
        );

        // If Clerk didn't redirect on this device, verification succeeded for another tab/device
        setStatus('verified_other_device');
      } catch (err) {
        if (err instanceof Error && isEmailLinkError(err)) {
          if (err.code === EmailLinkErrorCodeStatus.Expired) {
            setStatus('expired');
            setErrorMessage('This magic link has expired. Request a fresh link to continue.');
            return;
          }
          if (err.code === EmailLinkErrorCodeStatus.ClientMismatch) {
            setStatus('verified_other_device');
            return;
          }
        }
        setStatus('failed');
        setErrorMessage('We could not verify this magic link. Please request a new one.');
      }
    }

    void verify();
  }, [clerk, retryHref, router, safeRedirectUrl]);

  const titleByStatus: Record<VerifyStatus, string> = {
    loading: 'Verifying your link',
    verified_other_device: 'Email verified',
    expired: 'Magic link expired',
    failed: 'Verification failed',
  };

  const subtitleByStatus: Record<VerifyStatus, string> = {
    loading: 'Confirming your magic link and signing you in.',
    verified_other_device:
      'You can close this tab and return to the window where you requested the link.',
    expired: 'Magic links are single-use and expire shortly for your security.',
    failed: 'This link may have already been used or is no longer valid.',
  };

  return (
    <AuthShell title={titleByStatus[status]} subtitle={subtitleByStatus[status]}>
      {status === 'loading' && (
        <div
          className="flex flex-col items-center justify-center gap-4 py-6"
          role="status"
          aria-live="polite"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded border border-subtle bg-surface">
            <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" />
          </div>
          <p className="text-xs text-secondary">One moment...</p>
        </div>
      )}

      {status === 'verified_other_device' && (
        <div className="flex flex-col items-center gap-5 py-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded border border-success-border bg-success-bg">
            <CheckCircle2 size={22} className="text-success-solid" aria-hidden="true" />
          </div>
          <p className="text-sm leading-relaxed text-primary">
            Your original tab will sign in automatically, or you can continue right here.
          </p>
          <Button asChild className="h-10 w-full text-sm">
            <Link href={safeRedirectUrl}>Continue to Life Timeline</Link>
          </Button>
        </div>
      )}

      {(status === 'expired' || status === 'failed') && (
        <div className="flex flex-col gap-5">
          <div className="flex justify-center pt-1">
            <div className="flex h-12 w-12 items-center justify-center rounded border border-danger-border bg-danger-bg">
              <MailX size={22} className="text-danger-solid" aria-hidden="true" />
            </div>
          </div>
          {errorMessage && <AuthAlert variant="error" message={errorMessage} />}
          <Button asChild className="h-10 w-full text-sm">
            <Link href={retryHref}>
              {mode === 'login' ? 'Back to sign in' : 'Back to sign up'}
            </Link>
          </Button>
        </div>
      )}
    </AuthShell>
  );
}
