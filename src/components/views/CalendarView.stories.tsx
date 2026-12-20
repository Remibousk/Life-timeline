import { useEffect, useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CalendarView } from './CalendarView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

function WithCalendarApiMock({
  mode,
  children,
}: {
  mode: 'connected' | 'disconnected';
  children: ReactNode;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/api/calendar/events')) {
        if (mode === 'disconnected') {
          return new Response(
            JSON.stringify({ error: 'Google account not connected' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            events: sample.googleEvents,
            syncedTaskIds: ['task-launch'],
            syncedPairs: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return originalFetch(input, init);
    };
    const frameId = requestAnimationFrame(() => setReady(true));
    return () => {
      cancelAnimationFrame(frameId);
      window.fetch = originalFetch;
    };
  }, [mode]);

  return ready ? <>{children}</> : null;
}

const meta: Meta<typeof CalendarView> = {
  title: 'Views/CalendarView',
  component: CalendarView,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      view={{ initialView: 'calendar' }}
    >
      <WithCalendarApiMock mode="connected">
        <div className="h-screen bg-surface">
          <CalendarView />
        </div>
      </WithCalendarApiMock>
    </MockAppProviders>
  ),
};

export const GoogleDisconnected: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      view={{ initialView: 'calendar' }}
    >
      <WithCalendarApiMock mode="disconnected">
        <div className="h-screen bg-surface">
          <CalendarView />
        </div>
      </WithCalendarApiMock>
    </MockAppProviders>
  ),
};
