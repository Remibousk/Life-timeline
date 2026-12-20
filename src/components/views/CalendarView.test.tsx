import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { format } from 'date-fns';
import { CalendarView } from './CalendarView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

describe('CalendarView', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    const sample = createSampleWorkspaceData();
    globalThis.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            events: sample.googleEvents,
            syncedTaskIds: ['task-launch'],
            syncedPairs: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    ) as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('switches between Month, Week, and Day modes via ButtonGroup', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData();
    const today = new Date();

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <CalendarView />
      </MockAppProviders>
    );

    const monthBtn = screen.getByRole('button', { name: 'Month' });
    const weekBtn = screen.getByRole('button', { name: 'Week' });
    const dayBtn = screen.getByRole('button', { name: 'Day' });

    expect(monthBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      format(today, 'MMMM yyyy')
    );

    await user.click(weekBtn);
    expect(weekBtn).toHaveAttribute('aria-pressed', 'true');
    expect(monthBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(dayBtn);
    expect(dayBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      format(today, 'EEEE, MMMM d, yyyy')
    );
  });

  it('supports keyboard activation on day cells and event chips', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData();
    const today = new Date();
    const onOpenAddEventModal = vi.fn();
    const onOpenEventFullScreen = vi.fn();

    render(
      <MockAppProviders
        timeline={{ initialTasks: tasks, initialSections: sections }}
        ui={{ onOpenAddEventModal, onOpenEventFullScreen }}
      >
        <CalendarView />
      </MockAppProviders>
    );

    const todayCellButton = screen.getByRole('button', {
      name: `Add event on ${format(today, 'MMMM d, yyyy')}`,
    });
    todayCellButton.focus();
    await user.keyboard('{Enter}');

    expect(onOpenAddEventModal).toHaveBeenCalledWith(
      null,
      false,
      format(today, 'yyyy-MM-dd')
    );

    // Wait for Google Calendar fetch to resolve, then activate a local event chip via keyboard
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Half Marathon Training Block' }).length).toBeGreaterThan(0);
    });

    const localEventButton = screen.getAllByRole('button', {
      name: 'Half Marathon Training Block',
    })[0];
    localEventButton.focus();
    await user.keyboard('{Enter}');

    expect(onOpenEventFullScreen).toHaveBeenCalledWith('task-marathon');
  });

  it('renders theme-adaptive Remos category tokens on local and synced event chips', async () => {
    const { tasks, sections } = createSampleWorkspaceData();

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <CalendarView />
      </MockAppProviders>
    );

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Half Marathon Training Block' }).length).toBeGreaterThan(0);
    });

    // Local green task uses theme-adaptive --category-green tokens (not raw #4A8336)
    const greenChip = screen.getAllByRole('button', {
      name: 'Half Marathon Training Block',
    })[0];
    expect(greenChip.getAttribute('style')).toContain('var(--category-green-20)');
    expect(greenChip.getAttribute('style')).toContain('var(--category-green)');
    expect(greenChip.getAttribute('style')).not.toContain('#4A8336');

    // Synced task uses Remos purple category alpha token
    const syncedChip = screen.getAllByRole('button', {
      name: 'Launch Remos Design System',
    })[0];
    expect(syncedChip.className).toContain('bg-[var(--category-purple-20)]');
  });

  it('displays a warning Alert banner when Google Calendar returns 403', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Google account not connected' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      })
    ) as unknown as typeof fetch;

    const { tasks, sections } = createSampleWorkspaceData();

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <CalendarView />
      </MockAppProviders>
    );

    expect(await screen.findByText('Google account not connected')).toBeInTheDocument();
  });
});
