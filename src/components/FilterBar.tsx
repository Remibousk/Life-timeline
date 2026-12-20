'use client';

import { useMemo } from 'react';
import { X, Tag } from 'lucide-react';
import {
  AppSidebarToggle,
  Button,
  Chip,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@remos/ui';
import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import {
  ALL_SECTIONS_VALUE,
  UNSECTIONED_VALUE,
  hasActiveFilters,
  sectionFilterToSelectValue,
  selectValueToSectionFilter,
} from '@/lib/filters';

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
    <div className="flex flex-shrink-0 flex-wrap items-center gap-2 border-b border-subtle px-3 py-2">
      {/* Opens the navigation drawer on small screens (the rail is hidden there). */}
      <AppSidebarToggle target="mobile" className="md:hidden" />

      <SearchInput
        size="sm"
        value={filters.searchQuery ?? ''}
        onValueChange={(value) => updateFilter('searchQuery', value || undefined)}
        placeholder="Search tasks..."
        aria-label="Search tasks"
        wrapperClassName="min-w-[180px] max-w-xs flex-1"
      />

      {sections.length > 0 && (
        <Select
          value={sectionFilterToSelectValue(filters.sectionId)}
          onValueChange={(value) => updateFilter('sectionId', selectValueToSectionFilter(value))}
        >
          <SelectTrigger size="sm" aria-label="Filter by section" className="w-auto min-w-[140px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SECTIONS_VALUE}>All sections</SelectItem>
            <SelectItem value={UNSECTIONED_VALUE}>Unsectioned</SelectItem>
            <SelectSeparator />
            {sections.map((section) => (
              <SelectItem key={section.id} value={section.id}>
                {section.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      {availableTags.length > 0 && (
        <div
          role="group"
          aria-label="Filter by tag"
          className="flex max-w-full items-center gap-1 overflow-x-auto"
        >
          <Tag aria-hidden size={12} className="mr-0.5 flex-shrink-0 text-tertiary" />
          {availableTags.slice(0, 8).map((tag) => (
            <Chip
              key={tag}
              size="sm"
              selected={filters.tags.includes(tag)}
              onSelectedChange={() => toggleTag(tag)}
            >
              #{tag}
            </Chip>
          ))}
        </div>
      )}

      {active && (
        <Button variant="ghost" size="sm" className="ml-auto" onClick={clearFilters}>
          <X aria-hidden className="size-3.5" />
          Clear
        </Button>
      )}
    </div>
  );
}
