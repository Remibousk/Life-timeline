import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SignupForm } from '@/components/auth/SignupForm';
import { AuthCardSkeleton } from '@/components/auth/AuthCardSkeleton';

export const metadata: Metadata = {
  title: 'Sign up · Life Timeline',
  description: 'Create your Life Timeline account to map your goals and milestones.',
};

export default function SignupPage() {
  return (
    <Suspense
      fallback={<AuthCardSkeleton title="Create your account" />}
    >
      <SignupForm />
    </Suspense>
  );
}
