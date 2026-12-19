import { format, isValid } from 'date-fns';

const DATE_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidYmd(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Extracts a canonical calendar date key ("YYYY-MM-DD") without UTC-offset shifts.
 * - For "YYYY-MM-DD" or ISO strings ("YYYY-MM-DDT..."), validates and returns the date prefix.
 * - For Date objects, formats using local calendar year/month/day.
 */
export function toDateKey(input: string | Date | null | undefined): string | null {
  if (!input) return null;

  if (input instanceof Date) {
    if (!isValid(input)) return null;
    const y = input.getFullYear();
    const m = String(input.getMonth() + 1).padStart(2, '0');
    const d = String(input.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  const prefix = trimmed.slice(0, 10);
  const match = DATE_KEY_REGEX.exec(prefix);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isValidYmd(year, month, day)) {
      return prefix;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (!isValid(parsed)) return null;
  return toDateKey(parsed);
}

/**
 * Parses a date key ("YYYY-MM-DD") or ISO string into a local-midnight Date.
 * Never shifts across timezones and never throws on invalid input (returns null).
 */
export function parseLocalDate(input: string | Date | null | undefined): Date | null {
  const key = toDateKey(input);
  if (!key) return null;
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Adds a signed integer number of calendar days to a "YYYY-MM-DD" key using UTC math
 * (immune to Daylight Saving Time transitions).
 */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const key = toDateKey(dateKey);
  if (!key) return dateKey;
  const [year, month, day] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Exact calendar day difference (endKey - startKey), immune to DST.
 */
export function diffDaysDateKey(startKey: string, endKey: string): number {
  const s = toDateKey(startKey);
  const e = toDateKey(endKey);
  if (!s || !e) return 0;
  const [sy, sm, sd] = s.split('-').map(Number);
  const [ey, em, ed] = e.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86_400_000);
}

/**
 * Converts an inclusive end date ("YYYY-MM-DD") to Google Calendar's exclusive end.date.
 */
export function inclusiveToExclusiveEndDate(endDateKey: string): string {
  return addDaysToDateKey(endDateKey, 1);
}

/**
 * Converts Google Calendar's exclusive all-day end.date to an inclusive "YYYY-MM-DD" end date,
 * clamped to never precede startDateKey.
 */
export function exclusiveToInclusiveEndDate(
  startDateKey: string,
  exclusiveEndDateKey: string
): string {
  const inclusive = addDaysToDateKey(exclusiveEndDateKey, -1);
  return inclusive < startDateKey ? startDateKey : inclusive;
}

/**
 * Formats a calendar date safely using date-fns without timezone shifts.
 */
export function formatDisplayDate(
  input: string | Date | null | undefined,
  pattern = 'MMM d, yyyy'
): string {
  const date = parseLocalDate(input);
  if (!date) return '';
  return format(date, pattern);
}

/**
 * Formats a due date relative to local Today / Tomorrow, or "MMM d".
 */
export function formatRelativeDueDate(
  dateStr: string | null | undefined,
  now: Date = new Date()
): string | null {
  const key = toDateKey(dateStr);
  if (!key) return null;

  const todayKey = toDateKey(now)!;
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  if (key === todayKey) return 'Today';
  if (key === tomorrowKey) return 'Tomorrow';

  const parsed = parseLocalDate(key);
  if (!parsed) return null;
  return format(parsed, 'MMM d');
}

/**
 * Returns true strictly when a calendar due date is before local Today.
 */
export function isDateOverdue(
  dateStr: string | null | undefined,
  now: Date = new Date()
): boolean {
  const key = toDateKey(dateStr);
  if (!key) return false;
  const todayKey = toDateKey(now)!;
  return key < todayKey;
}

/**
 * Converts a "YYYY-MM-DD" key to an ISO start-of-day UTC timestamp for API range queries.
 */
export function dateKeyToStartOfDayIso(dateKey: string): string | null {
  const key = toDateKey(dateKey);
  if (!key) return null;
  return `${key}T00:00:00.000Z`;
}

/**
 * Converts a "YYYY-MM-DD" key to an inclusive end-of-day UTC timestamp for API range queries.
 */
export function dateKeyToEndOfDayIso(dateKey: string): string | null {
  const key = toDateKey(dateKey);
  if (!key) return null;
  return `${key}T23:59:59.999Z`;
}
