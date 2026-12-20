'use client';

import { AuthShell } from '@/components/auth/AuthShell';

interface AuthCardSkeletonProps {
  title: string;
  subtitle?: string;
}

export function AuthCardSkeleton({ title, subtitle }: AuthCardSkeletonProps) {
  return (
    <AuthShell title={title} subtitle={subtitle}>
      <div className="flex flex-col gap-3.5" aria-busy="true" aria-live="polite">
        <div className="h-10 w-full animate-pulse rounded-[8px] bg-[var(--theme-background-neutral-hover)]" />
        <div className="my-1 h-px w-full bg-[var(--theme-border-neutral-default)]" />
        <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--theme-background-neutral-hover)]" />
        <div className="h-10 w-full animate-pulse rounded-xl bg-[var(--theme-background-neutral-hover)]" />
        <div className="mt-1 h-10 w-full animate-pulse rounded-[8px] bg-[var(--theme-background-neutral-hover)]" />
      </div>
    </AuthShell>
  );
}
