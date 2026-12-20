import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';
import { AuthCardSkeleton } from '@/components/auth/AuthCardSkeleton';

export const metadata: Metadata = {
  title: 'Sign in · Life Timeline',
  description: 'Sign in to your Life Timeline workspace.',
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={<AuthCardSkeleton title="Welcome" />}
    >
      <LoginForm />
    </Suspense>
  );
}
