'use client';

import { Separator, Skeleton } from '@remos/ui';
import { AuthShell } from '@/components/auth/AuthShell';

interface AuthCardSkeletonProps {
  title: string;
  subtitle?: string;
}

export function AuthCardSkeleton({ title, subtitle }: AuthCardSkeletonProps) {
  return (
    <AuthShell title={title} subtitle={subtitle}>
      <div className="flex flex-col gap-3.5" aria-busy="true" aria-live="polite">
        <Skeleton className="h-10 w-full rounded" />
        <Separator className="my-1" />
        <Skeleton className="h-10 w-full rounded" />
        <Skeleton className="h-10 w-full rounded" />
        <Skeleton className="mt-1 h-10 w-full rounded" />
      </div>
    </AuthShell>
  );
}
