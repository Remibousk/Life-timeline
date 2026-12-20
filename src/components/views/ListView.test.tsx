import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListView } from './ListView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const ANCHOR = new Date(2026, 4, 15, 12, 0, 0);

describe('ListView', () => {
  it('opens a task via keyboard activation (Enter) on the task row button', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const onSelectTask = vi.fn();
    const onOpenEventFullScreen = vi.fn();

    render(
      <MockAppProviders
        timeline={{ initialTasks: tasks, initialSections: sections }}
        ui={{ onSelectTask, onOpenEventFullScreen }}
      >
        <ListView />
      </MockAppProviders>
    );

    const taskButton = screen.getByRole('button', { name: /^Launch Remos Design System/i });
    taskButton.focus();
    await user.keyboard('{Enter}');

    expect(onSelectTask).toHaveBeenCalledWith('task-launch');
    expect(onOpenEventFullScreen).toHaveBeenCalledWith('task-launch');
  });

  it('toggles completion with the circle Checkbox and blocks completion for dependent tasks', async () => {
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
        <ListView />
      </MockAppProviders>
    );

    // Blocked task ("Publish Public Component Docs" depends on "Launch Remos Design System")
    const blockedCheckbox = screen.getByRole('checkbox', { name: 'Task is blocked' });
    expect(blockedCheckbox).toBeDisabled();
    expect(
      screen.getByLabelText('Blocked by: Launch Remos Design System')
    ).toBeInTheDocument();

    const launchCheckbox = screen.getByRole('checkbox', {
      name: 'Mark Launch Remos Design System as complete',
    });
    await user.click(launchCheckbox);

    expect(onToggleTaskComplete).toHaveBeenCalledWith('task-launch', true);
  });

  it('expands milestones and toggles collapsible sections', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const onUpdateSection = vi.fn();

    render(
      <MockAppProviders
        timeline={{
          initialTasks: tasks,
          initialSections: sections,
          onUpdateSection,
        }}
      >
        <ListView />
      </MockAppProviders>
    );

    // Subtasks start collapsed
    expect(screen.queryByText('Publish Storybook & component tests')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand milestones' }));
    expect(screen.getByText('Publish Storybook & component tests')).toBeInTheDocument();

    // Travel section starts collapsed -> clicking trigger expands it
    expect(screen.queryByText('Autumn Kyoto Trip')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Travel & Sabbatical' }));

    expect(onUpdateSection).toHaveBeenCalledWith(
      'sec-travel',
      { collapsed: false },
      expect.objectContaining({ id: 'sec-travel', collapsed: false })
    );
    expect(screen.getByText('Autumn Kyoto Trip')).toBeInTheDocument();
  });

  it('shows EmptyState with CTA when workspace has no tasks or sections', async () => {
    const user = userEvent.setup();
    const onOpenAddEventModal = vi.fn();

    render(
      <MockAppProviders
        timeline={{ initialTasks: [], initialSections: [] }}
        ui={{ onOpenAddEventModal }}
      >
        <ListView />
      </MockAppProviders>
    );

    expect(screen.getByText('No tasks yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /add your first task/i }));
    expect(onOpenAddEventModal).toHaveBeenCalledTimes(1);
  });

  it('confirms section deletion via ConfirmDialog with danger tone and moves tasks out', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const onDeleteSection = vi.fn();

    render(
      <MockAppProviders
        timeline={{
          initialTasks: tasks,
          initialSections: sections,
          onDeleteSection,
        }}
      >
        <ListView />
      </MockAppProviders>
    );

    await user.click(screen.getByRole('button', { name: 'Delete section Health & Training' }));

    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('Delete Section')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Are you sure you want to delete "Health & Training"/i)
    ).toBeInTheDocument();

    // Cancel leaves section intact
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onDeleteSection).not.toHaveBeenCalled();

    // Reopen and confirm delete
    await user.click(screen.getByRole('button', { name: 'Delete section Health & Training' }));
    const confirmDialog = screen.getByRole('alertdialog');
    await user.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));

    expect(onDeleteSection).toHaveBeenCalledWith('sec-health');
    expect(screen.queryByRole('button', { name: 'Health & Training' })).not.toBeInTheDocument();
    // Task from deleted section remains visible in Unsectioned
    expect(screen.getByText('Half Marathon Training Block')).toBeInTheDocument();
  });
});
