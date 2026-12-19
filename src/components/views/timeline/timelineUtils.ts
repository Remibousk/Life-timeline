import { Task, TaskWithChildren } from '@/types/goals';
import { toDateKey, addDaysToDateKey, diffDaysDateKey } from '@/lib/dates';

export const MAX_TIMELINE_CSS_WIDTH = 1_500_000;
export const MIN_TIMELINE_BAR_WIDTH = 48;
export const MIN_TIMELINE_SPAN_DAYS = 180;

export type TaskSpanKind = 'timeframe' | 'point-in-time' | 'ongoing';

export interface TaskSpan {
  kind: TaskSpanKind;
  startKey: string;
  endKey: string;
}

export interface FlattenedTask {
  task: TaskWithChildren;
  depth: number;
  hasChildren: boolean;
}

export interface TimelineRange {
  startKey: string;
  endKey: string;
  totalDays: number;
}

export interface YearTick {
  year: number;
  startPos: number;
  endPos: number;
}

export interface MonthTick {
  key: string;
  label: string;
  startPos: number;
  endPos: number;
  days: number[];
}

export interface DragResizeState {
  taskId: string;
  type: 'start' | 'end' | 'move';
  initialX: number;
  initialLeft: number;
  initialWidth: number;
  spanKind: TaskSpanKind;
  initialStartKey: string;
  initialEndKey: string;
  hasStartDate: boolean;
  hasTargetDate: boolean;
}

export interface ClampedGeometry {
  left: number;
  width: number;
}

export interface CompletedMilestoneEntry {
  milestone: Task;
  parentTask: TaskWithChildren;
}

export function getTaskSpan(task: Task, todayKey: string): TaskSpan | null {
  const startKey = toDateKey(task.startDate);
  const targetKey = toDateKey(task.targetDate);

  if (startKey && targetKey) {
    if (startKey === targetKey) {
      return { kind: 'point-in-time', startKey, endKey: targetKey };
    }
    const safeEnd = targetKey < startKey ? startKey : targetKey;
    return { kind: 'timeframe', startKey, endKey: safeEnd };
  }

  if (startKey && !targetKey) {
    const ongoingFloor = addDaysToDateKey(startKey, 90);
    const todayExtend = addDaysToDateKey(todayKey, 90);
    const visualEnd = ongoingFloor > todayExtend ? ongoingFloor : todayExtend;
    return { kind: 'ongoing', startKey, endKey: visualEnd };
  }

  if (!startKey && targetKey) {
    return { kind: 'point-in-time', startKey: targetKey, endKey: targetKey };
  }

  return null;
}

export function buildChildrenMap(tasks: TaskWithChildren[]): Map<string, string[]> {
  const taskIds = new Set(tasks.map((t) => t.id));
  const map = new Map<string, string[]>();

  for (const task of tasks) {
    if (!task.dependencies?.length) continue;
    for (const parentId of task.dependencies) {
      if (!taskIds.has(parentId)) continue;
      const list = map.get(parentId);
      if (list) list.push(task.id);
      else map.set(parentId, [task.id]);
    }
  }

  return map;
}

export function buildDescendantCountMap(
  tasks: TaskWithChildren[],
  childrenMap: Map<string, string[]>
): Map<string, number> {
  const cache = new Map<string, number>();

  const countDescendants = (taskId: string, pathVisited = new Set<string>()): number => {
    if (cache.has(taskId)) return cache.get(taskId)!;
    if (pathVisited.has(taskId)) return 0;

    const nextVisited = new Set(pathVisited);
    nextVisited.add(taskId);

    const children = childrenMap.get(taskId) ?? [];
    let count = children.length;
    for (const childId of children) {
      count += countDescendants(childId, nextVisited);
    }
    cache.set(taskId, count);
    return count;
  };

  const result = new Map<string, number>();
  for (const task of tasks) {
    result.set(task.id, countDescendants(task.id));
  }
  return result;
}

export function flattenTaskGraph(
  tasks: TaskWithChildren[],
  childrenMap: Map<string, string[]>,
  collapsedTasks: Set<string>
): FlattenedTask[] {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const result: FlattenedTask[] = [];

  const hasParent = new Set<string>();
  for (const task of tasks) {
    if (!task.dependencies?.length) continue;
    for (const parentId of task.dependencies) {
      if (taskMap.has(parentId)) {
        hasParent.add(task.id);
      }
    }
  }

  const hasCollapsedAncestor = (taskId: string, chain = new Set<string>()): boolean => {
    if (chain.has(taskId)) return false;
    chain.add(taskId);
    const task = taskMap.get(taskId);
    if (!task?.dependencies?.length) return false;

    for (const parentId of task.dependencies) {
      if (!taskMap.has(parentId)) continue;
      if (collapsedTasks.has(parentId)) return true;
      if (hasCollapsedAncestor(parentId, chain)) return true;
    }
    return false;
  };

  const addTaskAndChildren = (taskId: string, depth: number) => {
    if (visited.has(taskId)) return;
    visited.add(taskId);

    const task = taskMap.get(taskId);
    if (!task) return;

    const children = childrenMap.get(taskId) ?? [];
    result.push({ task, depth, hasChildren: children.length > 0 });

    if (!collapsedTasks.has(taskId)) {
      for (const childId of children) {
        addTaskAndChildren(childId, depth + 1);
      }
    }
  };

  for (const task of tasks) {
    if (!hasParent.has(task.id)) {
      addTaskAndChildren(task.id, 0);
    }
  }

  // Handle disconnected cycles safely
  for (const task of tasks) {
    if (!visited.has(task.id) && !hasCollapsedAncestor(task.id)) {
      addTaskAndChildren(task.id, 0);
    }
  }

  return result;
}

export function computeTimelineRange(
  flattenedTasks: FlattenedTask[],
  completedTasks: TaskWithChildren[],
  completedMilestones: CompletedMilestoneEntry[],
  todayKey: string
): TimelineRange {
  const keys: string[] = [];

  for (const { task } of flattenedTasks) {
    const span = getTaskSpan(task, todayKey);
    if (span) {
      keys.push(span.startKey, span.endKey);
    }
    for (const child of task.children) {
      const childKey = toDateKey(child.targetDate);
      if (childKey) keys.push(childKey);
    }
  }

  for (const task of completedTasks) {
    const s = toDateKey(task.startDate);
    const c = toDateKey(task.completedAt) ?? toDateKey(task.updatedAt);
    if (s) keys.push(s);
    if (c) keys.push(c);
  }

  for (const { milestone } of completedMilestones) {
    const c = toDateKey(milestone.completedAt) ?? toDateKey(milestone.updatedAt);
    if (c) keys.push(c);
  }

  if (keys.length === 0) {
    const startKey = addDaysToDateKey(todayKey, -180);
    const endKey = addDaysToDateKey(todayKey, 180);
    return {
      startKey,
      endKey,
      totalDays: diffDaysDateKey(startKey, endKey),
    };
  }

  let minKey = keys[0];
  let maxKey = keys[0];
  for (const key of keys) {
    if (key < minKey) minKey = key;
    if (key > maxKey) maxKey = key;
  }

  // Include today if within reasonable bounds, and guarantee minimum non-zero span
  const rawDays = diffDaysDateKey(minKey, maxKey);
  const paddingDays = Math.max(
    Math.ceil(rawDays * 0.1),
    Math.ceil((MIN_TIMELINE_SPAN_DAYS - rawDays) / 2),
    30
  );

  const startKey = addDaysToDateKey(minKey, -paddingDays);
  const endKey = addDaysToDateKey(maxKey, paddingDays);
  const totalDays = Math.max(1, diffDaysDateKey(startKey, endKey));

  return { startKey, endKey, totalDays };
}

export function getEffectiveScale(totalDays: number, requestedScale: number): number {
  if (totalDays <= 0) return requestedScale;
  const maxAllowedScale = MAX_TIMELINE_CSS_WIDTH / totalDays;
  return Math.min(requestedScale, maxAllowedScale);
}

export function dateKeyToX(dateKey: string, rangeStartKey: string, scale: number): number {
  return diffDaysDateKey(rangeStartKey, dateKey) * scale;
}

export function xToDateKey(x: number, rangeStartKey: string, scale: number): string {
  const days = Math.round(x / scale);
  return addDaysToDateKey(rangeStartKey, days);
}

export function getSpanWidth(startKey: string, endKey: string, scale: number): number {
  const days = Math.max(1, diffDaysDateKey(startKey, endKey));
  return Math.max(days * scale, MIN_TIMELINE_BAR_WIDTH);
}

export function clampDragGeometry(
  drag: Pick<DragResizeState, 'type' | 'initialLeft' | 'initialWidth'>,
  deltaX: number,
  minWidth = MIN_TIMELINE_BAR_WIDTH
): ClampedGeometry {
  if (drag.type === 'move') {
    return {
      left: Math.max(0, drag.initialLeft + deltaX),
      width: drag.initialWidth,
    };
  }

  if (drag.type === 'start') {
    const rightEdge = drag.initialLeft + drag.initialWidth;
    const clampedLeft = Math.max(0, Math.min(drag.initialLeft + deltaX, rightEdge - minWidth));
    return {
      left: clampedLeft,
      width: Math.max(minWidth, rightEdge - clampedLeft),
    };
  }

  return {
    left: drag.initialLeft,
    width: Math.max(minWidth, drag.initialWidth + deltaX),
  };
}

/**
 * Computes updated task date fields from a completed drag/resize gesture using the original
 * date keys + pixel delta, so short bars rendered at MIN_TIMELINE_BAR_WIDTH never stretch at low zoom
 * and deadline-only items never gain an unwanted startDate.
 */
export function computeDraggedTaskDates(
  drag: Pick<
    DragResizeState,
    'type' | 'spanKind' | 'initialStartKey' | 'initialEndKey' | 'hasStartDate' | 'hasTargetDate'
  >,
  deltaX: number,
  scale: number
): { startDate?: string; targetDate?: string } {
  const deltaDays = Math.round(deltaX / scale);

  if (drag.spanKind === 'ongoing') {
    return {
      startDate: addDaysToDateKey(drag.initialStartKey, deltaDays),
    };
  }

  if (drag.spanKind === 'point-in-time') {
    const shifted = addDaysToDateKey(drag.initialStartKey, deltaDays);
    if (!drag.hasStartDate && drag.hasTargetDate) {
      return { targetDate: shifted };
    }
    if (drag.hasStartDate && !drag.hasTargetDate) {
      return { startDate: shifted };
    }
    return { startDate: shifted, targetDate: shifted };
  }

  if (drag.type === 'move') {
    return {
      startDate: addDaysToDateKey(drag.initialStartKey, deltaDays),
      targetDate: addDaysToDateKey(drag.initialEndKey, deltaDays),
    };
  }

  if (drag.type === 'start') {
    const candidateStart = addDaysToDateKey(drag.initialStartKey, deltaDays);
    return {
      startDate: candidateStart > drag.initialEndKey ? drag.initialEndKey : candidateStart,
      targetDate: drag.initialEndKey,
    };
  }

  const candidateEnd = addDaysToDateKey(drag.initialEndKey, deltaDays);
  return {
    startDate: drag.initialStartKey,
    targetDate: candidateEnd < drag.initialStartKey ? drag.initialStartKey : candidateEnd,
  };
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function computeVisibleYears(
  range: TimelineRange,
  scale: number,
  visibleStartX: number,
  visibleEndX: number,
  overscanPx = 400
): YearTick[] {
  const startYear = Number(range.startKey.slice(0, 4));
  const endYear = Number(range.endKey.slice(0, 4));
  const minX = visibleStartX - overscanPx;
  const maxX = visibleEndX + overscanPx;
  const result: YearTick[] = [];

  for (let year = startYear; year <= endYear; year++) {
    const startPos = dateKeyToX(`${year}-01-01`, range.startKey, scale);
    const endPos = dateKeyToX(`${year + 1}-01-01`, range.startKey, scale);
    if (endPos < minX || startPos > maxX) continue;
    result.push({ year, startPos, endPos });
  }

  return result;
}

export function computeVisibleMonths(
  range: TimelineRange,
  scale: number,
  visibleStartX: number,
  visibleEndX: number,
  overscanPx = 600
): MonthTick[] {
  const minX = visibleStartX - overscanPx;
  const maxX = visibleEndX + overscanPx;

  const visibleStartKey = xToDateKey(Math.max(0, minX), range.startKey, scale);
  const visibleEndKey = xToDateKey(Math.max(0, maxX), range.startKey, scale);

  const clampedStartKey = visibleStartKey < range.startKey ? range.startKey : visibleStartKey;
  const clampedEndKey = visibleEndKey > range.endKey ? range.endKey : visibleEndKey;

  let year = Number(clampedStartKey.slice(0, 4));
  let month = Number(clampedStartKey.slice(5, 7)) - 1;
  const endYear = Number(clampedEndKey.slice(0, 4));
  const endMonth = Number(clampedEndKey.slice(5, 7)) - 1;

  const result: MonthTick[] = [];

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const mm = String(month + 1).padStart(2, '0');
    const monthStartKey = `${year}-${mm}-01`;
    const nextYear = month === 11 ? year + 1 : year;
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextMm = String(nextMonth + 1).padStart(2, '0');
    const monthEndKey = `${nextYear}-${nextMm}-01`;

    const startPos = dateKeyToX(monthStartKey, range.startKey, scale);
    const endPos = dateKeyToX(monthEndKey, range.startKey, scale);
    const monthWidth = endPos - startPos;
    const lastDay = daysInMonth(year, month);

    const maxLabels = Math.max(1, Math.floor(monthWidth / 20));
    let days: number[];
    if (maxLabels >= 7) {
      days = [1, 5, 10, 15, 20, 25].filter((d) => d < lastDay);
      days.push(lastDay);
    } else if (maxLabels >= 5) {
      days = [1, 10, 20].filter((d) => d < lastDay);
      days.push(lastDay);
    } else if (maxLabels >= 3) {
      days = [1, 15].filter((d) => d < lastDay);
      days.push(lastDay);
    } else if (maxLabels >= 2) {
      days = [1, lastDay];
    } else {
      days = [1];
    }

    result.push({
      key: monthStartKey,
      label: SHORT_MONTHS[month],
      startPos,
      endPos,
      days,
    });

    year = nextYear;
    month = nextMonth;
  }

  return result;
}

export function packCompletedTaskRows(completedTasks: TaskWithChildren[]) {
  const entries = completedTasks
    .map((task) => {
      const completedKey = toDateKey(task.completedAt) ?? toDateKey(task.updatedAt);
      const startKey = toDateKey(task.startDate) ?? completedKey;
      if (!startKey || !completedKey) return null;
      const safeEndKey = completedKey < startKey ? startKey : completedKey;
      return { task, startKey, endKey: safeEndKey };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => a.startKey.localeCompare(b.startKey));

  const rowEnds: string[] = [];
  const placements = entries.map((entry) => {
    let rowIndex = rowEnds.findIndex((endKey) => endKey <= entry.startKey);
    if (rowIndex === -1) {
      rowIndex = rowEnds.length;
      rowEnds.push(entry.endKey);
    } else if (entry.endKey > rowEnds[rowIndex]) {
      rowEnds[rowIndex] = entry.endKey;
    }
    return { ...entry, rowIndex };
  });

  return { placements, rowCount: rowEnds.length };
}
