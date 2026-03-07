"use client";

interface ViewLoadingSkeletonProps {
  title?: string;
  rows?: number;
}

export function ViewLoadingSkeleton({
  title = "Loading",
  rows = 6,
}: ViewLoadingSkeletonProps) {
  return (
    <div
      className="flex h-full flex-col bg-[var(--theme-elevation-default)]"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="border-b border-[var(--theme-border-neutral-default)] px-6 py-4">
        <div className="h-6 w-40 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
        <div className="mt-2 h-4 w-28 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
        <span className="sr-only">{title}</span>
      </div>

      <div className="flex-1 space-y-3 overflow-hidden px-6 py-5">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="rounded-xl border border-[var(--theme-border-neutral-low)] bg-[var(--theme-background-neutral-default)] px-4 py-4"
          >
            <div className="flex items-center gap-3">
              <div className="h-5 w-5 animate-pulse rounded-full bg-[var(--theme-background-neutral-hover)]" />
              <div className="min-w-0 flex-1">
                <div className="h-4 w-2/5 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
                <div className="mt-2 h-3 w-1/4 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
              </div>
              <div className="h-4 w-16 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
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
      className="flex h-full min-h-[200px] flex-col rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-default)] p-4"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[var(--theme-border-neutral-default)] pb-3">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="h-8 w-8 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]"
          />
        ))}
      </div>

      <div className="space-y-3">
        <div className="h-4 w-3/4 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
        <div className="h-4 w-5/6 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
        <div className="h-4 w-2/3 animate-pulse rounded-md bg-[var(--theme-background-neutral-hover)]" />
        <div className="h-24 animate-pulse rounded-lg bg-[var(--theme-background-neutral-hover)]" />
      </div>
    </div>
  );
}
