import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog, DialogContent, DialogTitle } from '@remos/ui';
import { MilestoneSidebar } from './MilestoneSidebar';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';
import { keepDialogOpenForLocalEscape } from '@/lib/dialog';

const ANCHOR = new Date(2026, 4, 15, 12, 0, 0);

describe('MilestoneSidebar', () => {
  it('sorts incomplete milestones before completed ones and collapses cleanly', async () => {
    const user = userEvent.setup();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
    const milestones = tasks.filter((t) => t.parentId === 'task-launch');
    const onMilestoneClick = vi.fn();

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <MilestoneSidebar
          parentId="task-launch"
          milestones={milestones}
          onMilestoneClick={onMilestoneClick}
        />
      </MockAppProviders>
    );

    const milestoneButtons = screen
      .getAllByRole('button')
      .filter((btn) =>
        milestones.some((m) => btn.textContent?.includes(m.title))
      );

    // Completed milestone ("Audit OKLCH token contrast") sorts after incomplete milestones
    expect(milestoneButtons[milestoneButtons.length - 1]).toHaveTextContent(
      'Audit OKLCH token contrast'
    );

    await user.click(milestoneButtons[0]);
    expect(onMilestoneClick).toHaveBeenCalledTimes(1);

    // Collapse & expand sidebar
    const collapseButton = screen.getByRole('button', { name: 'Collapse milestones' });
    expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
    await user.click(collapseButton);

    const expandButton = screen.getByRole('button', { name: 'Expand milestones' });
    expect(expandButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Audit OKLCH token contrast')).not.toBeInTheDocument();
  });

  it('cancels the inline add form on Escape without closing a surrounding Dialog', async () => {
    const user = userEvent.setup();
    const onDialogOpenChange = vi.fn();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);

    render(
      <MockAppProviders timeline={{ initialTasks: tasks, initialSections: sections }}>
        <Dialog open onOpenChange={onDialogOpenChange}>
          <DialogContent
            aria-describedby={undefined}
            onEscapeKeyDown={keepDialogOpenForLocalEscape}
          >
            <DialogTitle>Goal Editor</DialogTitle>
            <MilestoneSidebar
              parentId="task-launch"
              milestones={[]}
              onMilestoneClick={vi.fn()}
            />
          </DialogContent>
        </Dialog>
      </MockAppProviders>
    );

    expect(screen.getByText('No milestones yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add milestone/i }));
    const titleInput = screen.getByRole('textbox', { name: 'Milestone title' });
    expect(titleInput).toHaveAttribute('data-local-escape');

    await user.type(titleInput, 'Draft spec');
    await user.keyboard('{Escape}');

    // Inline form is dismissed, while the outer Dialog stayed open
    expect(screen.queryByRole('textbox', { name: 'Milestone title' })).not.toBeInTheDocument();
    expect(onDialogOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('validates title and due date before submitting a new milestone', async () => {
    const user = userEvent.setup();
    const onCreateTask = vi.fn();
    const { tasks, sections } = createSampleWorkspaceData(ANCHOR);

    render(
      <MockAppProviders
        timeline={{
          initialTasks: tasks,
          initialSections: sections,
          onCreateTask,
        }}
      >
        <MilestoneSidebar
          parentId="task-launch"
          milestones={[]}
          onMilestoneClick={vi.fn()}
        />
      </MockAppProviders>
    );

    await user.click(screen.getByRole('button', { name: /Add milestone/i }));
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a milestone title');

    await user.type(screen.getByRole('textbox', { name: 'Milestone title' }), 'Ship v1');
    await user.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent('Please select a due date');
    expect(onCreateTask).not.toHaveBeenCalled();
  });
});
