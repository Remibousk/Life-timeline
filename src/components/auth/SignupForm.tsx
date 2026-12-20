'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useSignUp } from '@clerk/nextjs';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { AuthShell } from '@/components/auth/AuthShell';
import {
  AuthAlert,
  GoogleAuthButton,
  MagicLinkSentPanel,
  OtpCodeInput,
  PasswordInput,
} from '@/components/auth/AuthPrimitives';
import {
  buildAuthLink,
  extractClerkError,
  getSafeRedirectUrl,
} from '@/components/auth/authUtils';

type SignupStep = 'details' | 'magic_link_sent' | 'verify_email';

const RESEND_COOLDOWN_SECONDS = 30;

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isLoaded: isSignUpLoaded, signUp, setActive } = useSignUp();

  const rawRedirectUrl = searchParams.get('redirect_url');
  const safeRedirectUrl = getSafeRedirectUrl(rawRedirectUrl, '/');
  const loginHref = buildAuthLink('/login', rawRedirectUrl);

  const [step, setStep] = React.useState<SignupStep>('details');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [code, setCode] = React.useState('');
  const [isLinkExpired, setIsLinkExpired] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isOAuthLoading, setIsOAuthLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  const [resendCooldown, setResendCooldown] = React.useState(0);

  const cancelEmailLinkRef = React.useRef<(() => void) | null>(null);

  // Cancel any active email-link polling on unmount
  React.useEffect(() => {
    return () => {
      cancelEmailLinkRef.current?.();
      cancelEmailLinkRef.current = null;
    };
  }, []);

  // Redirect already authenticated users away from /signup
  React.useEffect(() => {
    if (isAuthLoaded && isSignedIn) {
      router.replace(safeRedirectUrl);
    }
  }, [isAuthLoaded, isSignedIn, router, safeRedirectUrl]);

  // Resend cooldown timer
  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown]);

  const clearFeedback = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
  };

  const cancelActiveLinkFlow = () => {
    cancelEmailLinkRef.current?.();
    cancelEmailLinkRef.current = null;
  };

  const completeSession = async (sessionId: string | null) => {
    if (!setActive || !sessionId) {
      setErrorMessage(
        'Your account was created, but we could not start your session. Try signing in.'
      );
      return;
    }
    await setActive({ session: sessionId });
    router.replace(safeRedirectUrl);
  };

  const startMagicLinkVerification = async (trimmedEmail: string) => {
    if (!signUp) return;

    cancelActiveLinkFlow();
    setIsLinkExpired(false);

    const { startEmailLinkFlow, cancelEmailLinkFlow } = signUp.createEmailLinkFlow();
    cancelEmailLinkRef.current = cancelEmailLinkFlow;

    const verifyUrl = `${window.location.origin}/signup/verify?redirect_url=${encodeURIComponent(safeRedirectUrl)}`;

    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    setStep('magic_link_sent');

    try {
      const result = await startEmailLinkFlow({ redirectUrl: verifyUrl });

      const verificationStatus = result.verifications.emailAddress.status;
      if (verificationStatus === 'expired') {
        setIsLinkExpired(true);
        setErrorMessage('That magic link expired. Send a fresh link below.');
        return;
      }

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.missingFields?.includes('password')) {
        cancelActiveLinkFlow();
        setStep('details');
        setFieldErrors({ password: 'Please choose a password to finish creating your account.' });
      }
    } catch (err) {
      if (!cancelEmailLinkRef.current) return;
      cancelActiveLinkFlow();

      // Graceful fallback to 6-digit email code if magic link isn't enabled yet in Clerk Dashboard
      try {
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
        setCode('');
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setSuccessMessage(`We sent a 6-digit verification code to ${trimmedEmail}.`);
        setStep('verify_email');
        return;
      } catch {
        const parsed = extractClerkError(err, 'Unable to send verification link. Please try again.');
        setErrorMessage(parsed.message);
        setStep('details');
      }
    }
  };

  const handleGoogleSignUp = async () => {
    if (!isSignUpLoaded || !signUp) return;
    cancelActiveLinkFlow();
    clearFeedback();
    setIsOAuthLoading(true);

    try {
      await signUp.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: '/signup/sso-callback',
        redirectUrlComplete: safeRedirectUrl,
      });
    } catch (err) {
      const parsed = extractClerkError(err, 'Unable to start Google sign-up. Please try again.');
      setErrorMessage(parsed.message);
      setIsOAuthLoading(false);
    }
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignUpLoaded || !signUp) return;

    const trimmedEmail = email.trim();
    const nextFieldErrors: Record<string, string> = {};

    if (!trimmedEmail) {
      nextFieldErrors.email = 'Please enter your email address.';
    }
    if (password.length > 0 && password.length < 8) {
      nextFieldErrors.password = 'Password must be at least 8 characters.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      const result = await signUp.create({
        emailAddress: trimmedEmail,
        ...(password ? { password } : {}),
      });

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.missingFields?.includes('password') && !password) {
        setFieldErrors({ password: 'Please enter a password to create your account.' });
        return;
      }

      setIsSubmitting(false);
      void startMagicLinkVerification(trimmedEmail);
    } catch (err) {
      const parsed = extractClerkError(err, 'Could not create your account. Please try again.');
      setFieldErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setErrorMessage(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignUpLoaded || !signUp) return;

    if (code.trim().length < 6) {
      setFieldErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      setErrorMessage('Verification is not complete yet. Please check your code and try again.');
    } catch (err) {
      const parsed = extractClerkError(err, 'Invalid verification code. Please try again.');
      setFieldErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setErrorMessage(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendMagicLink = () => {
    if (resendCooldown > 0) return;
    clearFeedback();
    setSuccessMessage('A fresh magic link has been sent.');
    void startMagicLinkVerification(email.trim());
  };

  const handleResendCode = async () => {
    if (!isSignUpLoaded || !signUp || resendCooldown > 0) return;
    clearFeedback();

    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMessage('A new verification code has been sent.');
    } catch (err) {
      const parsed = extractClerkError(err, 'Unable to resend verification code right now.');
      setErrorMessage(parsed.message);
    }
  };

  const busy = isSubmitting || isOAuthLoading;
  const hasPassword = password.length > 0;

  const headerMeta: Record<SignupStep, { title: string; subtitle?: string }> = {
    details: {
      title: 'Create your account',
    },
    magic_link_sent: {
      title: 'Check your inbox',
      subtitle: 'We sent a magic link to verify your email and sign you in.',
    },
    verify_email: {
      title: 'Verify your email',
      subtitle: `Enter the 6-digit code sent to ${email.trim() || 'your email'}.`,
    },
  };

  const { title, subtitle } = headerMeta[step];

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <>
          Already have an account?{' '}
          <Link
            href={loginHref}
            className="font-medium text-[var(--theme-text-brand)] transition-opacity hover:underline hover:opacity-90"
          >
            Sign in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {errorMessage && <AuthAlert variant="error" message={errorMessage} />}
        {successMessage && <AuthAlert variant="success" message={successMessage} />}

        {step === 'details' && (
          <>
            <GoogleAuthButton
              onClick={handleGoogleSignUp}
              loading={isOAuthLoading}
              disabled={isSubmitting}
            />

            <div
              className="my-1 h-px w-full bg-[var(--theme-border-neutral-default)]"
              role="separator"
            />

            <form onSubmit={handleDetailsSubmit} className="flex flex-col gap-3" noValidate>
              <Input
                aria-label="Email address"
                type="email"
                name="email"
                placeholder="Email address"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }
                }}
                error={fieldErrors.email}
                disabled={busy}
                required
              />

              <PasswordInput
                aria-label="Password (optional)"
                name="password"
                placeholder="Password (optional)"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }
                }}
                error={fieldErrors.password}
                disabled={busy}
              />

              {/* Clerk Smart CAPTCHA mount point for custom sign-up flows */}
              <div id="clerk-captcha" className="empty:hidden" />

              <Button
                htmlType="submit"
                variant="primary"
                size="large"
                disabled={busy}
                className="mt-1 w-full"
                icon={
                  isSubmitting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : !hasPassword ? (
                    <Mail size={16} />
                  ) : undefined
                }
              >
                {isSubmitting
                  ? hasPassword
                    ? 'Creating account...'
                    : 'Sending link...'
                  : hasPassword
                    ? 'Create account'
                    : 'Continue with magic link'}
              </Button>
            </form>
          </>
        )}

        {step === 'magic_link_sent' && (
          <MagicLinkSentPanel
            email={email.trim()}
            isExpired={isLinkExpired}
            resendCooldown={resendCooldown}
            onResend={handleResendMagicLink}
            onBack={() => {
              cancelActiveLinkFlow();
              clearFeedback();
              setIsLinkExpired(false);
              setStep('details');
            }}
            backLabel="Change email"
          />
        )}

        {step === 'verify_email' && (
          <form onSubmit={handleVerifyEmailSubmit} className="flex flex-col gap-4" noValidate>
            <OtpCodeInput
              value={code}
              onChange={(val) => {
                setCode(val);
                if (fieldErrors.code) {
                  setFieldErrors((prev) => ({ ...prev, code: '' }));
                }
              }}
              error={fieldErrors.code}
              disabled={busy}
              label="Verification code"
            />

            <Button
              htmlType="submit"
              variant="primary"
              size="large"
              disabled={busy}
              className="mt-1 w-full"
              icon={isSubmitting ? <Loader2 size={16} className="animate-spin" /> : undefined}
            >
              {isSubmitting ? 'Verifying...' : 'Verify email'}
            </Button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  clearFeedback();
                  setCode('');
                  setStep('details');
                }}
                className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-low)] transition-colors hover:text-[var(--theme-text-default)]"
              >
                <ArrowLeft size={13} />
                Change email
              </button>

              <button
                type="button"
                onClick={handleResendCode}
                disabled={resendCooldown > 0 || isSubmitting}
                className="font-medium text-[var(--theme-text-brand)] transition-opacity hover:underline disabled:cursor-not-allowed disabled:text-[var(--theme-text-disabled)] disabled:no-underline"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
