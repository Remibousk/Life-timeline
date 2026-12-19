import { describe, it, expect } from 'vitest';
import {
  createTaskSchema,
  updateTaskSchema,
  createSectionSchema,
  calendarEventsQuerySchema,
  updateCalendarEventSchema,
  syncPullSchema,
  syncPushSchema,
} from './schemas';

describe('Zod validation schemas', () => {
  it('accepts valid task creation with YYYY-MM-DD or ISO dates and applies defaults', () => {
    const parsed = createTaskSchema.parse({
      title: '  Learn piano  ',
      startDate: '2026-05-01',
      targetDate: '2026-08-01',
    });

    expect(parsed.title).toBe('Learn piano');
    expect(parsed.description).toBe('');
    expect(parsed.completed).toBe(false);
    expect(parsed.tags).toEqual([]);
    expect(parsed.dependencies).toEqual([]);
    expect(parsed.order).toBe(0);
  });

  it('rejects tasks where targetDate precedes startDate', () => {
    const result = createTaskSchema.safeParse({
      title: 'Invalid range',
      startDate: '2026-06-10',
      targetDate: '2026-06-01',
    });
    expect(result.success).toBe(false);
  });

  it('rejects oversized descriptions and invalid hex colors', () => {
    expect(
      createTaskSchema.safeParse({
        title: 'Bad color',
        color: 'red',
      }).success
    ).toBe(false);

    expect(
      createTaskSchema.safeParse({
        title: 'Huge description',
        description: 'a'.repeat(50_001),
      }).success
    ).toBe(false);
  });

  it('allows clearing startDate/targetDate to null on updateTaskSchema', () => {
    const parsed = updateTaskSchema.parse({
      startDate: null,
      targetDate: null,
    });
    expect(parsed.startDate).toBeNull();
    expect(parsed.targetDate).toBeNull();
  });

  it('validates section creation', () => {
    const parsed = createSectionSchema.parse({ title: 'Career' });
    expect(parsed.order).toBe(0);
    expect(parsed.collapsed).toBe(false);
  });

  it('strictly validates Calendar and Sync endpoints', () => {
    expect(
      calendarEventsQuerySchema.safeParse({
        timeMin: '2026-05-01T00:00:00.000Z',
        timeMax: '2026-05-31T23:59:59.999Z',
      }).success
    ).toBe(true);

    expect(
      calendarEventsQuerySchema.safeParse({
        timeMin: '2026-06-01T00:00:00.000Z',
        timeMax: '2026-05-01T00:00:00.000Z',
      }).success
    ).toBe(false);

    // Rejects unknown Google Calendar fields (strict mode)
    expect(
      updateCalendarEventSchema.safeParse({
        summary: 'Meeting',
        attendees: [{ email: 'attacker@example.com' }],
      }).success
    ).toBe(false);

    // Enforces syncPushSchema UUID + max 50 cap
    expect(syncPushSchema.safeParse({ taskIds: [] }).success).toBe(false);
    expect(syncPushSchema.safeParse({ taskIds: ['not-a-uuid'] }).success).toBe(false);
    expect(
      syncPushSchema.safeParse({
        taskIds: Array.from({ length: 51 }, () => '550e8400-e29b-41d4-a716-446655440000'),
      }).success
    ).toBe(false);

    expect(
      syncPullSchema.safeParse({
        timeMin: '2026-05-01T00:00:00.000Z',
        timeMax: '2026-05-31T23:59:59.999Z',
      }).success
    ).toBe(true);
  });
});
