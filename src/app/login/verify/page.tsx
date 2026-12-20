import { Suspense } from 'react';
import type { Metadata } from 'next';
import { EmailLinkVerifyView } from '@/components/auth/EmailLinkVerifyView';
import { AuthCardSkeleton } from '@/components/auth/AuthCardSkeleton';

export const metadata: Metadata = {
  title: 'Verify sign in · Life Timeline',
};

export default function LoginVerifyPage() {
  return (
    <Suspense
      fallback={
        <AuthCardSkeleton
          title="Verifying your link"
          subtitle="Confirming your magic link and signing you in."
        />
      }
    >
      <EmailLinkVerifyView mode="login" />
    </Suspense>
  );
}
