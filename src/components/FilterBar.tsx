'use client';

import { useMemo } from 'react';
import { Search, X, Tag } from 'lucide-react';
import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { hasActiveFilters } from '@/lib/filters';

export function FilterBar() {
  const { filters, updateFilter, clearFilters } = useView();
  const { tasks, getSections } = useTimeline();

  const sections = getSections();

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const task of tasks) {
      for (const tag of task.tags) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort();
  }, [tasks]);

  const active = hasActiveFilters(filters);

  const toggleTag = (tag: string) => {
    const exists = filters.tags.includes(tag);
    updateFilter(
      'tags',
      exists ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag]
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] px-4 py-2 flex-shrink-0">
      {/* Search input */}
      <div className="relative flex-1 min-w-[180px] max-w-xs">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-icon-low)]"
        />
        <input
          type="search"
          value={filters.searchQuery ?? ''}
          onChange={(e) => updateFilter('searchQuery', e.target.value || undefined)}
          placeholder="Search tasks..."
          aria-label="Search tasks"
          className="w-full rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] py-1.5 pl-8 pr-3 text-xs text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-low)] focus:border-[var(--theme-border-brand)] focus:outline-none"
        />
      </div>

      {/* Section filter */}
      {sections.length > 0 && (
        <select
          aria-label="Filter by section"
          value={
            filters.sectionId === undefined
              ? '__all__'
              : filters.sectionId === null
                ? '__unsectioned__'
                : filters.sectionId
          }
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__all__') updateFilter('sectionId', undefined);
            else if (val === '__unsectioned__') updateFilter('sectionId', null);
            else updateFilter('sectionId', val);
          }}
          className="rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] px-2.5 py-1.5 text-xs text-[var(--theme-text-default)] focus:border-[var(--theme-border-brand)] focus:outline-none"
        >
          <option value="__all__">All sections</option>
          <option value="__unsectioned__">Unsectioned</option>
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.title}
            </option>
          ))}
        </select>
      )}

      {/* Tag pills */}
      {availableTags.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto max-w-full">
          <Tag size={12} className="text-[var(--theme-icon-low)] flex-shrink-0 mr-0.5" />
          {availableTags.slice(0, 8).map((tag) => {
            const selected = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)] border border-[var(--theme-border-brand)]'
                    : 'bg-[var(--theme-background-neutral-default)] text-[var(--theme-text-low)] border border-[var(--theme-border-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] hover:text-[var(--theme-text-default)]'
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}

      {/* Clear all filters */}
      {active && (
        <button
          type="button"
          onClick={clearFilters}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)] hover:text-[var(--theme-text-default)] transition-colors"
        >
          <X size={12} />
          Clear
        </button>
      )}
    </div>
  );
}
