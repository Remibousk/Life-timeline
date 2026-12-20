import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TimelineControls } from './TimelineControls';
import { ZOOM_LEVELS } from '@/contexts/ViewContext';

const meta: Meta<typeof TimelineControls> = {
  title: 'Views/Timeline/TimelineControls',
  component: TimelineControls,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {
  render: function InteractiveTimelineControlsStory() {
    const [index, setIndex] = useState(2);
    const [todayClicks, setTodayClicks] = useState(0);

    return (
      <div className="overflow-hidden rounded-window border border-subtle bg-surface">
        <div className="p-4 text-center text-xs text-secondary">
          Zoom level: <strong className="text-primary">{ZOOM_LEVELS[index].label}</strong>
          {todayClicks > 0 && ` · Scrolled to today (${todayClicks})`}
        </div>
        <TimelineControls
          zoomLabel={ZOOM_LEVELS[index].label}
          onZoomOut={() => setIndex((i) => Math.max(0, i - 1))}
          onZoomIn={() => setIndex((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))}
          onScrollToNow={() => setTodayClicks((c) => c + 1)}
        />
      </div>
    );
  },
};

export const YearZoom: Story = {
  args: {
    zoomLabel: 'Year',
    onZoomIn: () => {},
    onZoomOut: () => {},
    onScrollToNow: () => {},
  },
};

export const DayZoom: Story = {
  args: {
    zoomLabel: 'Day',
    onZoomIn: () => {},
    onZoomOut: () => {},
    onScrollToNow: () => {},
  },
};
