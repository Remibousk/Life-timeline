import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TooltipProvider } from '@remos/ui';
import { TimelineControls } from './TimelineControls';

describe('TimelineControls', () => {
  it('renders zoom level in a polite live region and triggers zoom and today actions', async () => {
    const user = userEvent.setup();
    const onZoomIn = vi.fn();
    const onZoomOut = vi.fn();
    const onScrollToNow = vi.fn();

    render(
      <TooltipProvider delayDuration={0}>
        <TimelineControls
          zoomLabel="Month"
          onZoomIn={onZoomIn}
          onZoomOut={onZoomOut}
          onScrollToNow={onScrollToNow}
        />
      </TooltipProvider>
    );

    const zoomGroup = screen.getByRole('group', { name: 'Zoom' });
    expect(zoomGroup).toBeInTheDocument();

    const zoomStatus = screen.getByText('Month');
    expect(zoomStatus).toHaveAttribute('aria-live', 'polite');

    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(onZoomOut).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(onZoomIn).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Go to Today' }));
    expect(onScrollToNow).toHaveBeenCalledTimes(1);
  });
});
