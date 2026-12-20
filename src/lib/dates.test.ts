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
  hasTimeComponent,
  dateKeyToStartOfDayIso,
  dateKeyToEndOfDayIso,
  dateKeysToRange,
  rangeToDateKeys,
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

  it('detects timed ISO timestamps vs date-only strings', () => {
    expect(hasTimeComponent('2026-05-01T14:30:00+11:00')).toBe(true);
    expect(hasTimeComponent('2026-05-01T09:00:00.000Z')).toBe(true);
    expect(hasTimeComponent('2026-05-01')).toBe(false);
    expect(hasTimeComponent('2026-05-01T00:00:00.000Z')).toBe(false);
    expect(hasTimeComponent(null)).toBe(false);
  });

  it('builds local-midnight start-of-day and end-of-day ISO query timestamps', () => {
    const startIso = dateKeyToStartOfDayIso('2026-05-01');
    const endIso = dateKeyToEndOfDayIso('2026-05-01');
    expect(startIso).not.toBeNull();
    expect(endIso).not.toBeNull();

    const startDate = new Date(startIso!);
    expect(startDate.getFullYear()).toBe(2026);
    expect(startDate.getMonth()).toBe(4);
    expect(startDate.getDate()).toBe(1);
    expect(startDate.getHours()).toBe(0);
    expect(startDate.getMinutes()).toBe(0);

    const endDate = new Date(endIso!);
    expect(endDate.getFullYear()).toBe(2026);
    expect(endDate.getMonth()).toBe(4);
    expect(endDate.getDate()).toBe(1);
    expect(endDate.getHours()).toBe(23);
    expect(endDate.getMinutes()).toBe(59);

    expect(dateKeyToEndOfDayIso('')).toBeNull();
  });
});

describe('date range picker mapping', () => {
  it('maps stored keys to local-midnight range endpoints', () => {
    const range = dateKeysToRange('2026-05-01', '2026-09-01', true);
    expect(range?.from).toEqual(new Date(2026, 4, 1));
    expect(range?.to).toEqual(new Date(2026, 8, 1));
  });

  it('drops the end when the item has no end date', () => {
    expect(dateKeysToRange('2026-05-01', '2026-09-01', false)).toEqual({
      from: new Date(2026, 4, 1),
      to: undefined,
    });
  });

  it('returns null when nothing is set', () => {
    expect(dateKeysToRange('', '', true)).toBeNull();
    expect(dateKeysToRange('', '2026-09-01', false)).toBeNull();
  });

  it('round-trips through rangeToDateKeys', () => {
    const range = dateKeysToRange('2026-12-31', '2027-01-01', true);
    expect(rangeToDateKeys(range, true)).toEqual({ startKey: '2026-12-31', endKey: '2027-01-01' });
    expect(rangeToDateKeys(range, false)).toEqual({ startKey: '2026-12-31', endKey: '' });
    expect(rangeToDateKeys(undefined, true)).toEqual({ startKey: '', endKey: '' });
  });
});
