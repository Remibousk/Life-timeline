'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useSignIn } from '@clerk/nextjs';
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

type LoginStep =
  | 'form'
  | 'magic_link_sent'
  | 'forgot_password'
  | 'reset_password'
  | 'verify_email_code'
  | 'second_factor';

const RESEND_COOLDOWN_SECONDS = 30;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth();
  const { isLoaded: isSignInLoaded, signIn, setActive } = useSignIn();

  const rawRedirectUrl = searchParams.get('redirect_url');
  const safeRedirectUrl = getSafeRedirectUrl(rawRedirectUrl, '/');
  const signupHref = buildAuthLink('/signup', rawRedirectUrl);

  const [step, setStep] = React.useState<LoginStep>('form');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [code, setCode] = React.useState('');
  const [secondFactorStrategy, setSecondFactorStrategy] = React.useState<'email_code' | 'totp'>('totp');
  const [emailAddressId, setEmailAddressId] = React.useState<string | null>(null);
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

  // Redirect already authenticated users away from /login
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

  const resetToForm = () => {
    cancelActiveLinkFlow();
    clearFeedback();
    setCode('');
    setNewPassword('');
    setIsLinkExpired(false);
    setStep('form');
  };

  const completeSession = async (sessionId: string | null) => {
    if (!setActive || !sessionId) {
      setErrorMessage('Unable to start your session. Please try signing in again.');
      return;
    }
    await setActive({ session: sessionId });
    router.replace(safeRedirectUrl);
  };

  const startMagicLinkPolling = async (targetEmailAddressId: string) => {
    if (!signIn) return;

    cancelActiveLinkFlow();
    setIsLinkExpired(false);
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    setStep('magic_link_sent');

    const { startEmailLinkFlow, cancelEmailLinkFlow } = signIn.createEmailLinkFlow();
    cancelEmailLinkRef.current = cancelEmailLinkFlow;

    const verifyUrl = `${window.location.origin}/login/verify?redirect_url=${encodeURIComponent(safeRedirectUrl)}`;

    try {
      const result = await startEmailLinkFlow({
        emailAddressId: targetEmailAddressId,
        redirectUrl: verifyUrl,
      });

      const verificationStatus = result.firstFactorVerification?.status;
      if (verificationStatus === 'expired') {
        setIsLinkExpired(true);
        setErrorMessage('That magic link expired. Send a fresh link below.');
        return;
      }

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.status === 'needs_second_factor') {
        const emailSecondFactor = result.supportedSecondFactors?.find(
          (factor) => factor.strategy === 'email_code'
        );
        if (emailSecondFactor) {
          await signIn.prepareSecondFactor({ strategy: 'email_code' });
          setSecondFactorStrategy('email_code');
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
        } else {
          setSecondFactorStrategy('totp');
        }
        setCode('');
        setStep('second_factor');
      }
    } catch (err) {
      // Ignore cancellation when user navigates back
      if (!cancelEmailLinkRef.current) return;
      const parsed = extractClerkError(err, 'Unable to send magic link. Please try again.');
      setErrorMessage(parsed.message);
      setStep('form');
    }
  };

  const handleGoogleSignIn = async () => {
    if (!isSignInLoaded || !signIn) return;
    cancelActiveLinkFlow();
    clearFeedback();
    setIsOAuthLoading(true);

    try {
      await signIn.authenticateWithRedirect({
        strategy: 'oauth_google',
        redirectUrl: '/login/sso-callback',
        redirectUrlComplete: safeRedirectUrl,
      });
    } catch (err) {
      const parsed = extractClerkError(err, 'Unable to start Google sign-in. Please try again.');
      setErrorMessage(parsed.message);
      setIsOAuthLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignInLoaded || !signIn) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Please enter your email address.' });
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    // If the user typed a password, authenticate with email + password
    if (password.length > 0) {
      try {
        const result = await signIn.create({
          identifier: trimmedEmail,
          password,
        });

        if (result.status === 'complete') {
          await completeSession(result.createdSessionId);
          return;
        }

        if (result.status === 'needs_second_factor') {
          const emailSecondFactor = result.supportedSecondFactors?.find(
            (factor) => factor.strategy === 'email_code'
          );
          if (emailSecondFactor) {
            await signIn.prepareSecondFactor({ strategy: 'email_code' });
            setSecondFactorStrategy('email_code');
            setResendCooldown(RESEND_COOLDOWN_SECONDS);
          } else {
            setSecondFactorStrategy('totp');
          }
          setCode('');
          setStep('second_factor');
          return;
        }

        if (result.status === 'needs_new_password') {
          setErrorMessage('Your password must be reset before signing in.');
          setStep('forgot_password');
          return;
        }

        setErrorMessage('Additional verification is required to complete sign-in.');
      } catch (err) {
        const parsed = extractClerkError(err, 'Invalid email or password. Please try again.');
        setFieldErrors(parsed.fieldErrors);
        if (Object.keys(parsed.fieldErrors).length === 0) {
          setErrorMessage(parsed.message);
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Otherwise authenticate passwordlessly via magic link (falling back to email code if needed)
    try {
      const attempt = await signIn.create({ identifier: trimmedEmail });

      if (attempt.status === 'complete') {
        await completeSession(attempt.createdSessionId);
        return;
      }

      const emailLinkFactor = attempt.supportedFirstFactors?.find(
        (factor): factor is Extract<typeof factor, { strategy: 'email_link' }> =>
          factor.strategy === 'email_link'
      );

      if (emailLinkFactor) {
        setEmailAddressId(emailLinkFactor.emailAddressId);
        setIsSubmitting(false);
        void startMagicLinkPolling(emailLinkFactor.emailAddressId);
        return;
      }

      const emailCodeFactor = attempt.supportedFirstFactors?.find(
        (factor): factor is Extract<typeof factor, { strategy: 'email_code' }> =>
          factor.strategy === 'email_code'
      );

      if (emailCodeFactor) {
        await signIn.prepareFirstFactor({
          strategy: 'email_code',
          emailAddressId: emailCodeFactor.emailAddressId,
        });
        setEmailAddressId(emailCodeFactor.emailAddressId);
        setCode('');
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setStep('verify_email_code');
        return;
      }

      const hasPasswordFactor = attempt.supportedFirstFactors?.some(
        (factor) => factor.strategy === 'password'
      );
      if (hasPasswordFactor) {
        setFieldErrors({ password: 'Enter your password to sign in to this account.' });
        return;
      }

      setErrorMessage(
        'No email sign-in method is available for this account. Try Continue with Google.'
      );
    } catch (err) {
      const parsed = extractClerkError(err, 'Could not find an account with that email.');
      setFieldErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setErrorMessage(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignInLoaded || !signIn) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Please enter your email address.' });
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: trimmedEmail,
      });
      setCode('');
      setNewPassword('');
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMessage(`We sent a 6-digit reset code to ${trimmedEmail}.`);
      setStep('reset_password');
    } catch (err) {
      const parsed = extractClerkError(
        err,
        'Could not send a reset code. Check your email and try again.'
      );
      setFieldErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setErrorMessage(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignInLoaded || !signIn) return;

    const nextFieldErrors: Record<string, string> = {};
    if (code.trim().length < 6) {
      nextFieldErrors.code = 'Enter the 6-digit code from your email.';
    }
    if (newPassword.length < 8) {
      nextFieldErrors.password = 'Password must be at least 8 characters.';
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code: code.trim(),
        password: newPassword,
      });

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.status === 'needs_second_factor') {
        const emailSecondFactor = result.supportedSecondFactors?.find(
          (factor) => factor.strategy === 'email_code'
        );
        if (emailSecondFactor) {
          await signIn.prepareSecondFactor({ strategy: 'email_code' });
          setSecondFactorStrategy('email_code');
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
        } else {
          setSecondFactorStrategy('totp');
        }
        setCode('');
        setStep('second_factor');
        return;
      }

      setErrorMessage('Could not finish resetting your password. Please try again.');
    } catch (err) {
      const parsed = extractClerkError(err, 'Invalid reset code or password. Please try again.');
      setFieldErrors(parsed.fieldErrors);
      if (Object.keys(parsed.fieldErrors).length === 0) {
        setErrorMessage(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyEmailCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignInLoaded || !signIn) return;

    if (code.trim().length < 6) {
      setFieldErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: 'email_code',
        code: code.trim(),
      });

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      if (result.status === 'needs_second_factor') {
        setSecondFactorStrategy('totp');
        setCode('');
        setStep('second_factor');
        return;
      }

      setErrorMessage('Verification incomplete. Please try again.');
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

  const handleSecondFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignInLoaded || !signIn) return;

    if (code.trim().length < 6) {
      setFieldErrors({ code: 'Enter the 6-digit verification code.' });
      return;
    }

    clearFeedback();
    setIsSubmitting(true);

    try {
      const result = await signIn.attemptSecondFactor({
        strategy: secondFactorStrategy,
        code: code.trim(),
      });

      if (result.status === 'complete') {
        await completeSession(result.createdSessionId);
        return;
      }

      setErrorMessage('Verification incomplete. Please try again.');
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
    if (!emailAddressId || resendCooldown > 0) return;
    clearFeedback();
    setSuccessMessage('A fresh magic link has been sent.');
    void startMagicLinkPolling(emailAddressId);
  };

  const handleResendCode = async () => {
    if (!isSignInLoaded || !signIn || resendCooldown > 0) return;
    clearFeedback();

    try {
      if (step === 'reset_password') {
        await signIn.create({
          strategy: 'reset_password_email_code',
          identifier: email.trim(),
        });
      } else if (step === 'verify_email_code' && emailAddressId) {
        await signIn.prepareFirstFactor({
          strategy: 'email_code',
          emailAddressId,
        });
      } else if (step === 'second_factor' && secondFactorStrategy === 'email_code') {
        await signIn.prepareSecondFactor({ strategy: 'email_code' });
      }
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMessage('A new verification code has been sent.');
    } catch (err) {
      const parsed = extractClerkError(err, 'Unable to resend code right now.');
      setErrorMessage(parsed.message);
    }
  };

  const busy = isSubmitting || isOAuthLoading;
  const hasPassword = password.length > 0;

  const headerMeta: Record<LoginStep, { title: string; subtitle?: string }> = {
    form: {
      title: 'Welcome',
    },
    magic_link_sent: {
      title: 'Check your inbox',
      subtitle: 'We sent a one-click sign-in link to your email.',
    },
    forgot_password: {
      title: 'Reset your password',
      subtitle: 'Enter your account email and we will send you a 6-digit code.',
    },
    reset_password: {
      title: 'Choose a new password',
      subtitle: `Enter the code sent to ${email.trim() || 'your email'} and set a new password.`,
    },
    verify_email_code: {
      title: 'Check your email',
      subtitle: `Enter the 6-digit sign-in code sent to ${email.trim() || 'your email'}.`,
    },
    second_factor: {
      title: 'Two-step verification',
      subtitle:
        secondFactorStrategy === 'email_code'
          ? `Enter the 6-digit code sent to ${email.trim() || 'your email'}.`
          : 'Enter the 6-digit code from your authenticator app.',
    },
  };

  const { title, subtitle } = headerMeta[step];

  return (
    <AuthShell
      title={title}
      subtitle={subtitle}
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link
            href={signupHref}
            className="font-medium text-[var(--theme-text-brand)] transition-opacity hover:underline hover:opacity-90"
          >
            Sign up
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        {errorMessage && <AuthAlert variant="error" message={errorMessage} />}
        {successMessage && <AuthAlert variant="success" message={successMessage} />}

        {step === 'form' && (
          <>
            <GoogleAuthButton
              onClick={handleGoogleSignIn}
              loading={isOAuthLoading}
              disabled={isSubmitting}
            />

            <div
              className="my-1 h-px w-full bg-[var(--theme-border-neutral-default)]"
              role="separator"
            />

            <form onSubmit={handleFormSubmit} className="flex flex-col gap-3" noValidate>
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

              <div className="flex flex-col gap-1.5">
                <PasswordInput
                  aria-label="Password (optional)"
                  name="password"
                  placeholder="Password (optional)"
                  autoComplete="current-password"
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

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setStep('forgot_password');
                    }}
                    className="rounded text-xs font-medium text-[var(--theme-text-low)] transition-colors hover:text-[var(--theme-text-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)]"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>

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
                    ? 'Signing in...'
                    : 'Sending link...'
                  : hasPassword
                    ? 'Sign in'
                    : 'Send magic link'}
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
            onBack={resetToForm}
          />
        )}

        {step === 'forgot_password' && (
          <form onSubmit={handleForgotPasswordSubmit} className="flex flex-col gap-4" noValidate>
            <Input
              aria-label="Email address"
              type="email"
              name="reset-email"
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
              autoFocus
              required
            />

            <Button
              htmlType="submit"
              variant="primary"
              size="large"
              disabled={busy}
              className="mt-1 w-full"
              icon={isSubmitting ? <Loader2 size={16} className="animate-spin" /> : undefined}
            >
              {isSubmitting ? 'Sending code...' : 'Send reset code'}
            </Button>

            <Button
              htmlType="button"
              variant="text-subtle"
              size="medium"
              onClick={resetToForm}
              disabled={isSubmitting}
              className="w-full"
              icon={<ArrowLeft size={15} />}
            >
              Back to sign in
            </Button>
          </form>
        )}

        {step === 'reset_password' && (
          <form onSubmit={handleResetPasswordSubmit} className="flex flex-col gap-4" noValidate>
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
              label="Reset code"
            />

            <PasswordInput
              aria-label="New password"
              name="new-password"
              placeholder="New password"
              autoComplete="new-password"
              hint="At least 8 characters"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: '' }));
                }
              }}
              error={fieldErrors.password}
              disabled={busy}
              required
            />

            <Button
              htmlType="submit"
              variant="primary"
              size="large"
              disabled={busy}
              className="mt-1 w-full"
              icon={isSubmitting ? <Loader2 size={16} className="animate-spin" /> : undefined}
            >
              {isSubmitting ? 'Updating password...' : 'Reset password'}
            </Button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={resetToForm}
                className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-low)] transition-colors hover:text-[var(--theme-text-default)]"
              >
                <ArrowLeft size={13} />
                Back to sign in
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

        {(step === 'verify_email_code' || step === 'second_factor') && (
          <form
            onSubmit={
              step === 'verify_email_code'
                ? handleVerifyEmailCodeSubmit
                : handleSecondFactorSubmit
            }
            className="flex flex-col gap-4"
            noValidate
          >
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
              {isSubmitting ? 'Verifying...' : 'Verify and sign in'}
            </Button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={resetToForm}
                className="inline-flex items-center gap-1 font-medium text-[var(--theme-text-low)] transition-colors hover:text-[var(--theme-text-default)]"
              >
                <ArrowLeft size={13} />
                Back to sign in
              </button>

              {(step === 'verify_email_code' || secondFactorStrategy === 'email_code') && (
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendCooldown > 0 || isSubmitting}
                  className="font-medium text-[var(--theme-text-brand)] transition-opacity hover:underline disabled:cursor-not-allowed disabled:text-[var(--theme-text-disabled)] disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}
