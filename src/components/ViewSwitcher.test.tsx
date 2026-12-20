import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppShell, AppSidebar, AppSidebarContent } from '@remos/ui';
import { ViewSwitcher } from './ViewSwitcher';
import { MockAppProviders } from '@/test/mockProviders';
import type { ViewType } from '@/types/goals';

function renderViewSwitcher(
  initialView: ViewType = 'timeline',
  onViewChange?: (view: ViewType) => void
) {
  return render(
    <MockAppProviders view={{ initialView, onViewChange }}>
      <AppShell>
        <AppSidebar aria-label="Navigation">
          <AppSidebarContent>
            <ViewSwitcher />
          </AppSidebarContent>
        </AppSidebar>
      </AppShell>
    </MockAppProviders>
  );
}

describe('ViewSwitcher', () => {
  it('marks the active view with aria-current="page"', () => {
    renderViewSwitcher('calendar');

    expect(screen.getByRole('button', { name: 'Calendar' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: 'Timeline' })).not.toHaveAttribute(
      'aria-current'
    );
    expect(screen.getByRole('button', { name: 'Tasks' })).not.toHaveAttribute(
      'aria-current'
    );
    expect(screen.getByRole('button', { name: 'Completed' })).not.toHaveAttribute(
      'aria-current'
    );
  });

  it('switches views and updates aria-current="page" when clicked', async () => {
    const user = userEvent.setup();
    const onViewChange = vi.fn();
    renderViewSwitcher('timeline', onViewChange);

    await user.click(screen.getByRole('button', { name: 'Tasks' }));
    expect(onViewChange).toHaveBeenCalledWith('list');
    expect(screen.getByRole('button', { name: 'Tasks' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    expect(screen.getByRole('button', { name: 'Timeline' })).not.toHaveAttribute(
      'aria-current'
    );

    await user.click(screen.getByRole('button', { name: 'Completed' }));
    expect(onViewChange).toHaveBeenCalledWith('completed');
    expect(screen.getByRole('button', { name: 'Completed' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });
});
