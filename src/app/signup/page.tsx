'use client';

import Link from 'next/link';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';

export default function SignupPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--theme-elevation-default)] px-4">
      <div className="w-full max-w-sm">
        <div className="bg-[var(--theme-elevation-low)] rounded-2xl p-8 shadow-sm border border-[var(--theme-border-neutral-low)]">
          <h1 className="text-2xl font-semibold text-[var(--theme-text-high)] text-center mb-6">
            Create an account
          </h1>

          <form className="flex flex-col gap-4">
            <Input
              label="Name"
              type="text"
              placeholder="Your name"
              autoComplete="name"
              required
            />

            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />

            <Input
              label="Confirm password"
              type="password"
              placeholder="••••••••"
              autoComplete="new-password"
              required
            />

            <Button htmlType="submit" size="large" className="w-full mt-2">
              Create account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--theme-text-low)]">
            Already have an account?{' '}
            <Link
              href="/login"
              className="text-[var(--theme-text-brand)] hover:underline font-medium"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
