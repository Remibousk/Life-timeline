import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppMain, AppShell } from '@remos/ui';
import { FilterBar } from './FilterBar';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';
import type { FilterState } from '@/types/goals';

const ANCHOR = new Date(2026, 4, 15, 12, 0, 0);

function renderFilterBar(
  initialFilters?: Partial<FilterState>,
  onFiltersChange?: (filters: FilterState) => void
) {
  const { tasks, sections } = createSampleWorkspaceData(ANCHOR);
  return render(
    <MockAppProviders
      timeline={{ initialTasks: tasks, initialSections: sections }}
      view={{ initialFilters, onFiltersChange }}
    >
      <AppShell>
        <AppMain>
          <FilterBar />
        </AppMain>
      </AppShell>
    </MockAppProviders>
  );
}

describe('FilterBar', () => {
  it('updates search query and clears it with the inline clear button', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    renderFilterBar(undefined, onFiltersChange);

    const searchInput = screen.getByRole('searchbox', { name: 'Search tasks' });
    await user.type(searchInput, 'Remos');

    expect(searchInput).toHaveValue('Remos');
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ searchQuery: 'Remos' })
    );

    const clearSearchButton = screen.getByRole('button', { name: /clear search/i });
    await user.click(clearSearchButton);

    expect(searchInput).toHaveValue('');
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ searchQuery: undefined })
    );
  });

  it('filters by section via the Remos Select dropdown', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    renderFilterBar(undefined, onFiltersChange);

    const trigger = screen.getByRole('combobox', { name: 'Filter by section' });
    expect(trigger).toHaveTextContent('All sections');

    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: 'Career & Craft' }));

    expect(trigger).toHaveTextContent('Career & Craft');
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ sectionId: 'sec-career' })
    );

    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: 'Unsectioned' }));

    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ sectionId: null })
    );
  });

  it('toggles tag chips on and off', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    renderFilterBar(undefined, onFiltersChange);

    const designChip = screen.getByRole('button', { name: '#design' });
    expect(designChip).toHaveAttribute('aria-pressed', 'false');

    await user.click(designChip);
    expect(designChip).toHaveAttribute('aria-pressed', 'true');
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ tags: ['design'] })
    );

    await user.click(designChip);
    expect(designChip).toHaveAttribute('aria-pressed', 'false');
    expect(onFiltersChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ tags: [] })
    );
  });

  it('shows Clear button when filters are active and resets all filters', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    renderFilterBar(
      { searchQuery: 'Launch', sectionId: 'sec-career', tags: ['design'] },
      onFiltersChange
    );

    const clearAllButton = screen.getByRole('button', { name: /^clear$/i });
    await user.click(clearAllButton);

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      tags: [],
      searchQuery: undefined,
      dateRange: undefined,
      sectionId: undefined,
    });
    expect(screen.queryByRole('button', { name: /^clear$/i })).not.toBeInTheDocument();
  });
});
