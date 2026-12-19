import { describe, it, expect } from 'vitest';
import {
  toDateKey,
  parseLocalDate,
  addDaysToDateKey,
  diffDaysDateKey,
  inclusiveToExclusiveEndDate,
  exclusiveToInclusiveEndDate,
  formatDisplayDate,
  formatRelativeDueDate,
  isDateOverdue,
  dateKeyToStartOfDayIso,
  dateKeyToEndOfDayIso,
} from './dates';

describe('dates utilities', () => {
  it('extracts canonical YYYY-MM-DD keys without UTC shifting', () => {
    expect(toDateKey('2026-05-10')).toBe('2026-05-10');
    expect(toDateKey('2026-05-10T00:00:00.000Z')).toBe('2026-05-10');
    expect(toDateKey('2026-05-10T23:59:59.000Z')).toBe('2026-05-10');
    expect(toDateKey(new Date(2026, 4, 10))).toBe('2026-05-10');
    expect(toDateKey('')).toBeNull();
    expect(toDateKey(null)).toBeNull();
    expect(toDateKey('2026-02-30')).toBeNull();
    expect(toDateKey('not-a-date')).toBeNull();
  });

  it('parses date keys into local midnight safely without throwing', () => {
    const parsed = parseLocalDate('2026-05-10');
    expect(parsed).not.toBeNull();
    expect(parsed!.getFullYear()).toBe(2026);
    expect(parsed!.getMonth()).toBe(4);
    expect(parsed!.getDate()).toBe(10);
    expect(parseLocalDate('invalid')).toBeNull();
  });

  it('performs DST-safe day addition and differences', () => {
    // Crosses US/EU DST boundaries in March and November
    expect(addDaysToDateKey('2026-03-07', 2)).toBe('2026-03-09');
    expect(diffDaysDateKey('2026-03-07', '2026-03-09')).toBe(2);
    expect(addDaysToDateKey('2026-10-31', 2)).toBe('2026-11-02');
    expect(diffDaysDateKey('2026-10-31', '2026-11-02')).toBe(2);
    expect(addDaysToDateKey('2024-02-28', 2)).toBe('2024-03-01');
  });

  it('translates inclusive UI end dates and exclusive Google Calendar all-day end dates', () => {
    expect(inclusiveToExclusiveEndDate('2026-05-01')).toBe('2026-05-02');
    expect(exclusiveToInclusiveEndDate('2026-05-01', '2026-05-02')).toBe('2026-05-01');
    expect(exclusiveToInclusiveEndDate('2026-05-01', '2026-05-06')).toBe('2026-05-05');
    // Clamps malformed exclusive end date to never precede start date
    expect(exclusiveToInclusiveEndDate('2026-05-05', '2026-05-05')).toBe('2026-05-05');
  });

  it('formats display dates and handles invalid inputs safely', () => {
    expect(formatDisplayDate('2026-05-10', 'MMM d, yyyy')).toBe('May 10, 2026');
    expect(formatDisplayDate('invalid')).toBe('');
    expect(formatDisplayDate(null)).toBe('');
  });

  it('computes relative due dates and overdue status against local Today', () => {
    const now = new Date(2026, 4, 10, 22, 30); // May 10, 2026 local evening
    expect(formatRelativeDueDate('2026-05-10', now)).toBe('Today');
    expect(formatRelativeDueDate('2026-05-11', now)).toBe('Tomorrow');
    expect(formatRelativeDueDate('2026-05-15', now)).toBe('May 15');

    expect(isDateOverdue('2026-05-10', now)).toBe(false);
    expect(isDateOverdue('2026-05-10T00:00:00.000Z', now)).toBe(false);
    expect(isDateOverdue('2026-05-09', now)).toBe(true);
    expect(isDateOverdue('2026-05-11', now)).toBe(false);
  });

  it('builds inclusive start-of-day and end-of-day ISO query timestamps', () => {
    expect(dateKeyToStartOfDayIso('2026-05-01')).toBe('2026-05-01T00:00:00.000Z');
    expect(dateKeyToEndOfDayIso('2026-05-01')).toBe('2026-05-01T23:59:59.999Z');
    expect(dateKeyToEndOfDayIso('')).toBeNull();
  });
});
