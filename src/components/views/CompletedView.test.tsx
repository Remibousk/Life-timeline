import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CompletedView } from './CompletedView';
import { EventFullScreen } from './EventFullScreen';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

// Keep Tiptap dynamic editor lightweight in jsdom when EventFullScreen mounts
vi.mock('@/components/MarkdownEditor', () => ({
  MarkdownEditor: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) => (
    <textarea
      aria-label="Description"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const ANCHOR = new Date(2026, 4, 15, 12, 0, 0);

describe('CompletedView', () => {
  it('renders EmptyState when there are no completed items', () => {
    render(
      <MockAppProviders timeline={{ initialTasks: [], initialSections: [] }}>
        <CompletedView />
      </MockAppProviders>
    );

    expect(screen.getByText('No completed items yet.')).toBeInTheDocument();
  });

  it('displays Task and Milestone badges along with parent task context', () => {
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <CompletedView />
      </MockAppProviders>
    );

    expect(screen.getByText('Complete Cross-Repo Accessibility Audit')).toBeInTheDocument();
    expect(screen.getByText('Audit OKLCH token contrast')).toBeInTheDocument();
    expect(screen.getByText('Launch Remos Design System')).toBeInTheDocument();

    expect(screen.getAllByText('Task').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Milestone')).toBeInTheDocument();
  });

  it('opens a completed item and allows restoring (uncompleting) it', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const onToggleTaskComplete = vi.fn();

    render(
      <MockAppProviders
        timeline={{
          initialTasks: tasks,
          initialSections: sections,
          onToggleTaskComplete,
        }}
      >
        <CompletedView />
        <EventFullScreen />
      </MockAppProviders>
    );

    await user.click(
      screen.getByRole('button', { name: /Complete Cross-Repo Accessibility Audit/i })
    );

    // EventFullScreen opens for the completed task
    await user.click(screen.getByRole('button', { name: 'More options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Restore' }));

    expect(onToggleTaskComplete).toHaveBeenCalledWith('task-completed-audit', false);

    // Close modal and verify restored task is no longer listed in CompletedView
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(
      screen.queryByRole('button', { name: /Complete Cross-Repo Accessibility Audit/i })
    ).not.toBeInTheDocument();
  });
});
