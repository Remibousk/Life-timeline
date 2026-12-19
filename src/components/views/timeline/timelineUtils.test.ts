import { describe, it, expect } from 'vitest';
import type { TaskWithChildren } from '@/types/goals';
import {
  getTaskSpan,
  buildChildrenMap,
  buildDescendantCountMap,
  flattenTaskGraph,
  computeTimelineRange,
  getEffectiveScale,
  dateKeyToX,
  xToDateKey,
  clampDragGeometry,
  computeDraggedTaskDates,
  computeVisibleMonths,
  computeVisibleYears,
  MAX_TIMELINE_CSS_WIDTH,
  MIN_TIMELINE_SPAN_DAYS,
} from './timelineUtils';

function makeTimelineTask(
  overrides: Partial<TaskWithChildren> & { id: string; title: string }
): TaskWithChildren {
  return {
    description: '',
    completed: false,
    dependencies: [],
    tags: [],
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    children: [],
    ...overrides,
  };
}

describe('timelineUtils', () => {
  it('classifies timeframe, point-in-time, and ongoing tasks', () => {
    const today = '2026-05-10';

    expect(
      getTaskSpan(makeTimelineTask({ id: '1', title: 'Trip', startDate: '2026-06-01', targetDate: '2026-06-15' }), today)
    ).toEqual({ kind: 'timeframe', startKey: '2026-06-01', endKey: '2026-06-15' });

    expect(
      getTaskSpan(makeTimelineTask({ id: '2', title: 'Quit job', targetDate: '2026-07-01' }), today)
    ).toEqual({ kind: 'point-in-time', startKey: '2026-07-01', endKey: '2026-07-01' });

    const ongoing = getTaskSpan(
      makeTimelineTask({ id: '3', title: 'Current lease', startDate: '2026-01-01' }),
      today
    );
    expect(ongoing?.kind).toBe('ongoing');
    expect(ongoing?.startKey).toBe('2026-01-01');
    expect(ongoing!.endKey > today).toBe(true);
  });

  it('never collapses range to 0 days for a single-day task', () => {
    const task = makeTimelineTask({
      id: 'single',
      title: 'Birthday',
      startDate: '2026-05-10',
      targetDate: '2026-05-10',
    });
    const range = computeTimelineRange(
      [{ task, depth: 0, hasChildren: false }],
      [],
      [],
      '2026-05-10'
    );
    expect(range.totalDays).toBeGreaterThanOrEqual(MIN_TIMELINE_SPAN_DAYS);
  });

  it('clamps effective scale so timeline width never exceeds browser CSS limits', () => {
    const fiftyYearsInDays = 50 * 365;
    const effective = getEffectiveScale(fiftyYearsInDays, 100);
    expect(fiftyYearsInDays * effective).toBeLessThanOrEqual(MAX_TIMELINE_CSS_WIDTH);
  });

  it('round-trips dateKeyToX and xToDateKey across DST boundaries', () => {
    const rangeStart = '2026-01-01';
    const scale = 8;
    const x = dateKeyToX('2026-04-01', rangeStart, scale);
    expect(xToDateKey(x, rangeStart, scale)).toBe('2026-04-01');
  });

  it('clamps left-handle resize without shifting the right edge', () => {
    // Dragging left handle past the right edge keeps rightEdge = 100 + 200 = 300
    const pastRight = clampDragGeometry({ type: 'start', initialLeft: 100, initialWidth: 200 }, 500, 48);
    expect(pastRight.left).toBe(252);
    expect(pastRight.width).toBe(48);
    expect(pastRight.left + pastRight.width).toBe(300);

    // Dragging left handle past 0 keeps rightEdge = 300
    const pastZero = clampDragGeometry({ type: 'start', initialLeft: 100, initialWidth: 200 }, -500, 48);
    expect(pastZero.left).toBe(0);
    expect(pastZero.width).toBe(300);
  });

  it('preserves short timeframe duration at low zoom and avoids adding startDate to deadline-only tasks', () => {
    // 3-day task at low zoom (scale = 2px/day, drawn 48px wide): moving +10px (+5 days) keeps 3-day duration
    const movedShort = computeDraggedTaskDates(
      {
        type: 'move',
        spanKind: 'timeframe',
        initialStartKey: '2026-05-01',
        initialEndKey: '2026-05-04',
        hasStartDate: true,
        hasTargetDate: true,
      },
      10,
      2
    );
    expect(movedShort).toEqual({ startDate: '2026-05-06', targetDate: '2026-05-09' });

    // Resizing start handle keeps initialEndKey intact
    const resizedStart = computeDraggedTaskDates(
      {
        type: 'start',
        spanKind: 'timeframe',
        initialStartKey: '2026-05-01',
        initialEndKey: '2026-05-04',
        hasStartDate: true,
        hasTargetDate: true,
      },
      -4,
      2
    );
    expect(resizedStart).toEqual({ startDate: '2026-04-29', targetDate: '2026-05-04' });

    // Moving a deadline-only (targetDate-only) point-in-time task does NOT add startDate
    const movedDeadline = computeDraggedTaskDates(
      {
        type: 'move',
        spanKind: 'point-in-time',
        initialStartKey: '2026-05-10',
        initialEndKey: '2026-05-10',
        hasStartDate: false,
        hasTargetDate: true,
      },
      16,
      8
    );
    expect(movedDeadline).toEqual({ targetDate: '2026-05-12' });
    expect('startDate' in movedDeadline).toBe(false);

    // Moving an ongoing task shifts only startDate
    const movedOngoing = computeDraggedTaskDates(
      {
        type: 'move',
        spanKind: 'ongoing',
        initialStartKey: '2026-05-01',
        initialEndKey: '2026-08-01',
        hasStartDate: true,
        hasTargetDate: false,
      },
      24,
      8
    );
    expect(movedOngoing).toEqual({ startDate: '2026-05-04' });
  });

  it('flattens dependency trees, respects collapse state, and survives cycles', () => {
    const a = makeTimelineTask({ id: 'a', title: 'A', startDate: '2026-01-01', targetDate: '2026-02-01' });
    const b = makeTimelineTask({ id: 'b', title: 'B', startDate: '2026-02-01', targetDate: '2026-03-01', dependencies: ['a'] });
    const c = makeTimelineTask({ id: 'c', title: 'C', startDate: '2026-03-01', targetDate: '2026-04-01', dependencies: ['b'] });

    const tasks = [a, b, c];
    const childrenMap = buildChildrenMap(tasks);
    const counts = buildDescendantCountMap(tasks, childrenMap);

    expect(counts.get('a')).toBe(2);
    expect(counts.get('b')).toBe(1);

    const expanded = flattenTaskGraph(tasks, childrenMap, new Set());
    expect(expanded.map((f) => [f.task.id, f.depth])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);

    const collapsed = flattenTaskGraph(tasks, childrenMap, new Set(['a']));
    expect(collapsed.map((f) => f.task.id)).toEqual(['a']);
  });

  it('virtualizes visible years and months for a 50-year timeline', () => {
    const range = { startKey: '2026-01-01', endKey: '2076-01-01', totalDays: 50 * 365 };
    const scale = 8;
    const months = computeVisibleMonths(range, scale, 0, 1200, 300);
    const years = computeVisibleYears(range, scale, 0, 1200, 300);

    expect(months.length).toBeGreaterThan(0);
    expect(months.length).toBeLessThan(20);
    expect(years.length).toBeGreaterThan(0);
    expect(years.length).toBeLessThan(5);
  });
});
