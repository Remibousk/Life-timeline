'use client';

import { ReactNode } from 'react';

interface MainContentAreaProps {
  children?: ReactNode;
  className?: string;
}

/**
 * MainContentArea - A layout component for the main content section.
 * 
 * Structure:
 * - Outer frame: elevation.low background (darker/muted)
 * - Inner frame: elevation.default background (main content surface)
 * - 8px corner radius on the content area
 * - Designed to work alongside the Sidebar component
 */
export function MainContentArea({ children, className = '' }: MainContentAreaProps) {
  return (
    <div className="flex-1 min-w-0 min-h-0 bg-[var(--theme-elevation-low)] p-3 overflow-hidden">
      <div
        className={`
          h-full w-full
          bg-[var(--theme-elevation-default)]
          border border-[var(--theme-border-neutral-default)]
          rounded-lg
          overflow-auto
          ${className}
        `}
        style={{ borderRadius: '8px' }}
      >
        {children}
      </div>
    </div>
  );
}
