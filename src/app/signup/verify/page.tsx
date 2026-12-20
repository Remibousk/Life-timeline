import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EmailLinkVerifyView } from '@/components/auth/EmailLinkVerifyView';
import { AuthCardSkeleton } from '@/components/auth/AuthCardSkeleton';

export const metadata: Metadata = {
  title: 'Verify email · Life Timeline',
};

export default function SignupVerifyPage() {
  return (
    <Suspense
      fallback={
        <AuthCardSkeleton
          title="Verifying your link"
          subtitle="Confirming your magic link and setting up your account."
        />
      }
    >
      <EmailLinkVerifyView mode="signup" />
    </Suspense>
  );
}
