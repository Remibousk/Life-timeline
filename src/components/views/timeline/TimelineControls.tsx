'use client';

import { memo } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { Button, IconButton, Separator, Tooltip } from '@remos/ui';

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
    <div className="flex flex-shrink-0 items-center justify-center gap-3 border-t border-subtle px-4 py-3">
      <div role="group" aria-label="Zoom" className="flex items-center gap-2">
        <Tooltip content="Zoom out">
          <IconButton size="sm" onClick={onZoomOut} aria-label="Zoom out">
            <ZoomOut aria-hidden />
          </IconButton>
        </Tooltip>
        <span aria-live="polite" className="min-w-[60px] text-center text-xs text-secondary">
          {zoomLabel}
        </span>
        <Tooltip content="Zoom in">
          <IconButton size="sm" onClick={onZoomIn} aria-label="Zoom in">
            <ZoomIn aria-hidden />
          </IconButton>
        </Tooltip>
      </div>
      <Separator orientation="vertical" className="h-4" />
      <Button variant="secondary" size="sm" onClick={onScrollToNow}>
        Go to Today
      </Button>
    </div>
  );
});
