import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '@remos/ui';
import { ErrorBoundary } from './ErrorBoundary';

function ExplodingWidget({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) {
    throw new Error('Failed to render timeline segment: invalid date interval.');
  }
  return (
    <div className="rounded-window border border-subtle bg-surface p-6 text-sm text-primary">
      Child component rendered cleanly without errors.
    </div>
  );
}

const meta: Meta<typeof ErrorBoundary> = {
  title: 'Components/ErrorBoundary',
  component: ErrorBoundary,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const InlineFallback: Story = {
  render: () => (
    <div className="h-[320px] rounded-window border border-subtle bg-surface">
      <ErrorBoundary fallbackTitle="Something went wrong in this view">
        <ExplodingWidget shouldThrow />
      </ErrorBoundary>
    </div>
  ),
};

export const OverlayFallback: Story = {
  parameters: {
    docs: {
      story: {
        inline: false,
        iframeHeight: 360,
      },
    },
  },
  render: function OverlayFallbackStory() {
    const [dismissed, setDismissed] = useState(false);

    return (
      <div className="space-y-4">
        {dismissed ? (
          <div className="flex items-center gap-3 rounded-window border border-subtle bg-surface p-4">
            <span className="text-sm text-secondary">Error dialog dismissed.</span>
            <Button size="sm" variant="secondary" onClick={() => setDismissed(false)}>
              Trigger error again
            </Button>
          </div>
        ) : (
          <ErrorBoundary
            overlay
            fallbackTitle="Error in event editor"
            onDismiss={() => setDismissed(true)}
          >
            <ExplodingWidget shouldThrow />
          </ErrorBoundary>
        )}
      </div>
    );
  },
};

export const HealthyChild: Story = {
  render: () => (
    <ErrorBoundary fallbackTitle="Something went wrong">
      <ExplodingWidget shouldThrow={false} />
    </ErrorBoundary>
  ),
};
