import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SyncModal } from './SyncModal';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const ANCHOR = new Date(2026, 4, 15, 12, 0, 0);

describe('SyncModal', () => {
  it('renders nothing when closed and opens a Radix Dialog when isOpen is true', () => {
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const { rerender } = render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <SyncModal isOpen={false} onClose={vi.fn()} />
      </MockAppProviders>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <SyncModal isOpen onClose={vi.fn()} />
      </MockAppProviders>
    );

    expect(
      screen.getByRole('dialog', { name: 'Sync with Google Calendar' })
    ).toBeInTheDocument();
  });

  it('switches between Push and Pull Radix Tabs and updates footer actions', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <SyncModal isOpen onClose={vi.fn()} />
      </MockAppProviders>
    );

    const pushTab = screen.getByRole('tab', { name: /Push to Google/i });
    const pullTab = screen.getByRole('tab', { name: /Pull from Google/i });

    expect(pushTab).toHaveAttribute('aria-selected', 'true');
    expect(pullTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('button', { name: 'Push 0 tasks' })).toBeDisabled();

    // Select all pushable tasks
    await user.click(screen.getByRole('button', { name: 'Select all' }));
    const pushBtn = screen.getByRole('button', { name: /Push \d+ tasks/i });
    expect(pushBtn).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Deselect all' })).toBeInTheDocument();

    // Switch to Pull tab
    await user.click(pullTab);
    expect(pullTab).toHaveAttribute('aria-selected', 'true');
    expect(pushTab).toHaveAttribute('aria-selected', 'false');
    expect(
      screen.getByText('Import events from Google Calendar as tasks')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Import Events/i })).toBeEnabled();
  });

  it('closes via Close button and via Escape key', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);

    const { rerender } = render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <SyncModal isOpen onClose={onClose} />
      </MockAppProviders>
    );

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledWith(false);

    onClose.mockClear();
    rerender(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <SyncModal isOpen onClose={onClose} />
      </MockAppProviders>
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledWith(false);
  });
});
