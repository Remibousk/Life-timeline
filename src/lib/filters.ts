import { Task, FilterState } from '@/types/goals';
import { toDateKey } from '@/lib/dates';

export function hasActiveFilters(filters: FilterState): boolean {
  return Boolean(
    filters.searchQuery?.trim() ||
      filters.tags.length > 0 ||
      filters.sectionId !== undefined ||
      filters.dateRange?.start ||
      filters.dateRange?.end
  );
}

export function matchesTaskFilters(task: Task, filters: FilterState): boolean {
  const query = filters.searchQuery?.trim().toLowerCase();
  if (query) {
    const inTitle = task.title.toLowerCase().includes(query);
    const inDesc = task.description.toLowerCase().includes(query);
    const inTags = task.tags.some((tag) => tag.toLowerCase().includes(query));
    if (!inTitle && !inDesc && !inTags) {
      return false;
    }
  }

  if (filters.tags.length > 0) {
    const taskTagSet = new Set(task.tags);
    const matchesAllTags = filters.tags.every((tag) => taskTagSet.has(tag));
    if (!matchesAllTags) return false;
  }

  if (filters.sectionId !== undefined) {
    const taskSection = task.sectionId ?? null;
    if (taskSection !== filters.sectionId) return false;
  }

  if (filters.dateRange && (filters.dateRange.start || filters.dateRange.end)) {
    const startKey = toDateKey(task.startDate) ?? toDateKey(task.targetDate);
    const endKey = toDateKey(task.targetDate) ?? startKey;
    if (!startKey || !endKey) return false;
    if (filters.dateRange.start && endKey < filters.dateRange.start) return false;
    if (filters.dateRange.end && startKey > filters.dateRange.end) return false;
  }

  return true;
}
