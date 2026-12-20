import { describe, it, expect } from 'vitest';
import {
  matchesTaskFilters,
  hasActiveFilters,
  sectionFilterToSelectValue,
  selectValueToSectionFilter,
  ALL_SECTIONS_VALUE,
  UNSECTIONED_VALUE,
} from './filters';
import type { Task, FilterState } from '@/types/goals';

const sampleTask: Task = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Move to Tokyo',
  description: 'Apply for visa and book flights',
  startDate: '2026-05-01',
  targetDate: '2026-09-01',
  completed: false,
  sectionId: 'sec-1',
  dependencies: [],
  tags: ['travel', 'life'],
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const emptyFilters: FilterState = {
  tags: [],
};

describe('task filtering', () => {
  it('detects active vs empty filter states', () => {
    expect(hasActiveFilters(emptyFilters)).toBe(false);
    expect(hasActiveFilters({ ...emptyFilters, searchQuery: 'tokyo' })).toBe(true);
    expect(hasActiveFilters({ ...emptyFilters, tags: ['travel'] })).toBe(true);
    expect(hasActiveFilters({ ...emptyFilters, sectionId: null })).toBe(true);
  });

  it('matches search query across title, description, and tags', () => {
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, searchQuery: 'TOKYO' })).toBe(true);
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, searchQuery: 'visa' })).toBe(true);
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, searchQuery: 'travel' })).toBe(true);
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, searchQuery: 'mars' })).toBe(false);
  });

  it('filters by tags, sectionId, and overlapping date ranges', () => {
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, tags: ['travel', 'life'] })).toBe(true);
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, tags: ['travel', 'work'] })).toBe(false);

    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, sectionId: 'sec-1' })).toBe(true);
    expect(matchesTaskFilters(sampleTask, { ...emptyFilters, sectionId: null })).toBe(false);

    expect(
      matchesTaskFilters(sampleTask, {
        ...emptyFilters,
        dateRange: { start: '2026-06-01', end: '2026-07-01' },
      })
    ).toBe(true);
    expect(
      matchesTaskFilters(sampleTask, {
        ...emptyFilters,
        dateRange: { start: '2026-10-01', end: '2026-12-01' },
      })
    ).toBe(false);

    // Empty dateRange does not drop undated tasks
    const undatedTask: Task = { ...sampleTask, startDate: null, targetDate: null };
    expect(
      matchesTaskFilters(undatedTask, {
        ...emptyFilters,
        dateRange: { start: '', end: '' },
      })
    ).toBe(true);
  });
});

describe('section filter select mapping', () => {
  it('round-trips all, unsectioned, and specific sections', () => {
    for (const sectionId of [undefined, null, 'sec-1'] as const) {
      expect(selectValueToSectionFilter(sectionFilterToSelectValue(sectionId))).toBe(sectionId);
    }
  });

  it('uses non-empty sentinel values for all/unsectioned', () => {
    expect(sectionFilterToSelectValue(undefined)).toBe(ALL_SECTIONS_VALUE);
    expect(sectionFilterToSelectValue(null)).toBe(UNSECTIONED_VALUE);
    expect(ALL_SECTIONS_VALUE).not.toBe('');
    expect(UNSECTIONED_VALUE).not.toBe('');
  });
});
