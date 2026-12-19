'use client';

import { memo } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '@/components/Button';

interface TimelineControlsProps {
  zoomLabel: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onScrollToNow: () => void;
}

export const TimelineControls = memo(function TimelineControls({
  zoomLabel,
  onZoomIn,
  onZoomOut,
  onScrollToNow,
}: TimelineControlsProps) {
  return (
    <div className="flex items-center justify-center gap-3 px-4 py-3 bg-[var(--theme-elevation-low)] border-t border-[var(--theme-border-neutral-default)] flex-shrink-0">
      <div className="flex items-center gap-2">
        <Button
          onClick={onZoomOut}
          kind="icon-button"
          size="small"
          variant="secondary"
          className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
          title="Zoom out"
          htmlType="button"
          icon={<ZoomOut size={14} />}
          aria-label="Zoom out"
        />
        <span className="text-xs text-[var(--theme-text-low)] min-w-[60px] text-center">
          {zoomLabel}
        </span>
        <Button
          onClick={onZoomIn}
          kind="icon-button"
          size="small"
          variant="secondary"
          className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
          title="Zoom in"
          htmlType="button"
          icon={<ZoomIn size={14} />}
          aria-label="Zoom in"
        />
      </div>
      <div className="w-px h-4 bg-[var(--theme-border-neutral-default)]" />
      <Button
        onClick={onScrollToNow}
        variant="secondary"
        size="small"
        className="px-3 py-1.5 text-xs border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors font-medium"
        htmlType="button"
      >
        Go to Today
      </Button>
    </div>
  );
});
