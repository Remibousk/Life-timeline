"use client";

import { Skeleton, SkeletonText } from "@remos/ui";

interface ViewLoadingSkeletonProps {
  title?: string;
  rows?: number;
}

export function ViewLoadingSkeleton({
  title = "Loading",
  rows = 6,
}: ViewLoadingSkeletonProps) {
  return (
    <div className="flex h-full flex-col" aria-live="polite" aria-busy="true">
      <div className="border-b border-subtle px-6 py-4">
        <Skeleton variant="text" className="h-6 w-40" />
        <Skeleton variant="text" className="mt-2 h-4 w-28" />
        <span className="sr-only">{title}</span>
      </div>

      <div className="flex-1 space-y-3 overflow-hidden px-6 py-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="rounded-window border border-subtle px-4 py-4">
            <div className="flex items-center gap-3">
              <Skeleton variant="circle" className="size-5" />
              <div className="min-w-0 flex-1">
                <Skeleton variant="text" className="h-4 w-2/5" />
                <Skeleton variant="text" className="mt-2 h-3 w-1/4" />
              </div>
              <Skeleton variant="text" className="h-4 w-16" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EditorLoadingSkeleton() {
  return (
    <div
      className="flex h-full min-h-[200px] flex-col rounded-window border border-subtle p-4"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-subtle pb-3">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} variant="rect" className="size-8" />
        ))}
      </div>

      <SkeletonText lines={3} />
      <Skeleton variant="rect" className="mt-3 h-24" />
      <span className="sr-only">Loading editor</span>
    </div>
  );
}
