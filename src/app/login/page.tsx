'use client';

import Link from 'next/link';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';

export default function LoginPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--theme-elevation-default)] px-4">
      <div className="w-full max-w-sm">
        <div className="bg-[var(--theme-elevation-low)] rounded-2xl p-8 shadow-sm border border-[var(--theme-border-neutral-low)]">
          <h1 className="text-2xl font-semibold text-[var(--theme-text-high)] text-center mb-6">
            Welcome back
          </h1>

          <form className="flex flex-col gap-4">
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
              autoComplete="current-password"
              required
            />

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-[var(--theme-text-default)]">
                <input
                  type="checkbox"
                  className="rounded border-[var(--theme-border-neutral-default)] text-[var(--theme-text-brand)] focus:ring-[var(--theme-border-brand)]"
                />
                Remember me
              </label>
              <Link
                href="/forgot-password"
                className="text-[var(--theme-text-brand)] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <Button htmlType="submit" size="large" className="w-full mt-2">
              Sign in
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-[var(--theme-text-low)]">
            Don&apos;t have an account?{' '}
            <Link
              href="/signup"
              className="text-[var(--theme-text-brand)] hover:underline font-medium"
            >
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
