'use client';

import { memo, RefObject } from 'react';
import { TaskWithChildren } from '@/types/goals';
import { toDateKey } from '@/lib/dates';
import {
  FlattenedTask,
  MonthTick,
  DragResizeState,
  CompletedMilestoneEntry,
  TaskSpanKind,
  getTaskSpan,
  dateKeyToX,
  getSpanWidth,
} from './timelineUtils';

interface ThemeColorSet {
  color: string;
  color20: string;
  color60: string;
}

interface CompletedPlacement {
  task: TaskWithChildren;
  startKey: string;
  endKey: string;
  rowIndex: number;
}

interface TimelineCanvasProps {
  timelineContentRef: RefObject<HTMLDivElement | null>;
  hoverLineRef: RefObject<HTMLDivElement | null>;
  timelineWidth: number;
  contentHeight: number;
  rangeStartKey: string;
  todayKey: string;
  todayPosition: number;
  effectiveScale: number;
  months: MonthTick[];
  flattenedTasks: FlattenedTask[];
  completedTasks: TaskWithChildren[];
  completedMilestones: CompletedMilestoneEntry[];
  completedPlacements: CompletedPlacement[];
  completedCount: number;
  isCompletedLaneExpanded: boolean;
  bandBaseTop: number;
  bandVerticalSpacing: number;
  completedLaneTop: number;
  completedLaneHeight: number;
  completedLanePadding: number;
  completedLaneBarHeight: number;
  completedLaneRowGap: number;
  defaultColorHex: string;
  dragging: DragResizeState | null;
  getColors: (hex: string) => ThemeColorSet;
  onContentScroll: (scrollLeft: number, scrollTop: number) => void;
  onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave: () => void;
  onCanvasClick: (e: React.MouseEvent<HTMLDivElement>) => void;
  onBarMouseDown: (
    e: React.MouseEvent,
    taskId: string,
    type: 'start' | 'end' | 'move',
    left: number,
    width: number,
    spanKind: TaskSpanKind,
    initialStartKey: string,
    initialEndKey: string,
    hasStartDate: boolean,
    hasTargetDate: boolean
  ) => void;
  onOpenTask: (taskId: string, parentId?: string) => void;
  onToggleCompletedLane: () => void;
}

export const TimelineCanvas = memo(function TimelineCanvas({
  timelineContentRef,
  hoverLineRef,
  timelineWidth,
  contentHeight,
  rangeStartKey,
  todayKey,
  todayPosition,
  effectiveScale,
  months,
  flattenedTasks,
  completedTasks,
  completedMilestones,
  completedPlacements,
  completedCount,
  isCompletedLaneExpanded,
  bandBaseTop,
  bandVerticalSpacing,
  completedLaneTop,
  completedLaneHeight,
  completedLanePadding,
  completedLaneBarHeight,
  completedLaneRowGap,
  defaultColorHex,
  dragging,
  getColors,
  onContentScroll,
  onMouseMove,
  onMouseLeave,
  onCanvasClick,
  onBarMouseDown,
  onOpenTask,
  onToggleCompletedLane,
}: TimelineCanvasProps) {
  return (
    <div className="flex-1 overflow-hidden">
      <div
        ref={timelineContentRef}
        className="h-full overflow-auto [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: 'none' }}
        data-timeline-content
        onScroll={(e) => onContentScroll(e.currentTarget.scrollLeft, e.currentTarget.scrollTop)}
      >
        <div
          className="relative"
          style={{ width: `${timelineWidth}px`, height: `${contentHeight}px` }}
          onMouseMove={onMouseMove}
          onMouseLeave={onMouseLeave}
          onClick={onCanvasClick}
        >
          {/* Virtualized month gridlines */}
          {months.map((month) => (
            <div
              key={`sep-${month.key}`}
              className="absolute top-0 bottom-0 w-px bg-[var(--border-default)] opacity-30"
              style={{ left: `${month.startPos}px` }}
            />
          ))}

          {/* Today marker */}
          {todayPosition >= 0 && todayPosition <= timelineWidth && (
            <>
              <div className="absolute -top-1" style={{ left: `${todayPosition - 8}px` }}>
                <div className="w-4 h-4 rotate-45 bg-success-solid rounded-[2px] shadow-sm" />
              </div>
              <div
                className="absolute top-4 bottom-4 w-px bg-success-solid/40"
                style={{ left: `${todayPosition}px` }}
              />
            </>
          )}

          {/* Task bars (timeframe, point-in-time, and ongoing) */}
          {flattenedTasks.map(({ task, depth }, index) => {
            const span = getTaskSpan(task, todayKey);
            if (!span) return null;

            const left = dateKeyToX(span.startKey, rangeStartKey, effectiveScale);
            const width =
              span.kind === 'point-in-time'
                ? Math.max(effectiveScale, 48)
                : getSpanWidth(span.startKey, span.endKey, effectiveScale);
            const top = bandBaseTop + index * bandVerticalSpacing;
            const bandColors = getColors(task.color || defaultColorHex);
            const isDraggingThis = dragging?.taskId === task.id;
            const barHeight = depth > 0 ? 32 : 40;
            const topOffset = depth > 0 ? 4 : 0;

            const totalChildren = task.children.length;
            const completedChildren = task.children.filter((c) => c.completed).length;
            const progress = totalChildren > 0 ? completedChildren / totalChildren : 0;

            const isOngoing = span.kind === 'ongoing';
            const isPoint = span.kind === 'point-in-time';

            return (
              <div
                key={task.id}
                data-task-id={task.id}
                title={
                  totalChildren > 0
                    ? `${task.title} (${completedChildren}/${totalChildren})`
                    : isOngoing
                      ? `${task.title} (Ongoing)`
                      : task.title
                }
                className={`absolute shadow-sm border border-subtle flex items-center text-sm font-medium text-primary overflow-hidden group ${
                  isOngoing ? 'rounded-l-lg border-r-dashed' : isPoint ? 'rounded-full' : 'rounded-lg'
                } ${
                  isDraggingThis ? 'cursor-grabbing shadow-lg' : 'cursor-grab hover:shadow-md'
                } transition-shadow`}
                style={{
                  left: `${left}px`,
                  top: `${top + topOffset}px`,
                  width: `${width}px`,
                  height: `${barHeight}px`,
                  backgroundColor: bandColors.color20,
                  borderStyle: isOngoing ? 'solid dashed solid solid' : undefined,
                }}
              >
                {progress > 0 && (
                  <div
                    className="absolute left-0 top-0 bottom-0 rounded-lg transition-[width] duration-300 ease-out"
                    style={{
                      width: `${progress * 100}%`,
                      backgroundColor: bandColors.color60,
                    }}
                  />
                )}

                {!isPoint && (
                  <div
                    className="absolute left-0 top-0 bottom-0 w-2 hover:bg-gray-a5 cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                    onMouseDown={(e) =>
                      onBarMouseDown(
                        e,
                        task.id,
                        'start',
                        left,
                        width,
                        span.kind,
                        span.startKey,
                        span.endKey,
                        Boolean(task.startDate),
                        Boolean(task.targetDate)
                      )
                    }
                  >
                    <div className="w-0.5 h-4 bg-[var(--text-secondary)] rounded-full" />
                  </div>
                )}

                <div
                  role="button"
                  tabIndex={0}
                  aria-label={
                    totalChildren > 0
                      ? `${task.title} (${completedChildren} of ${totalChildren} milestones completed)`
                      : isOngoing
                        ? `${task.title} (Ongoing)`
                        : task.title
                  }
                  className="flex-1 px-3 h-full flex items-center min-w-0 relative z-[1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      onOpenTask(task.id);
                    }
                  }}
                  onMouseDown={(e) =>
                    onBarMouseDown(
                      e,
                      task.id,
                      'move',
                      left,
                      width,
                      span.kind,
                      span.startKey,
                      span.endKey,
                      Boolean(task.startDate),
                      Boolean(task.targetDate)
                    )
                  }
                >
                  {isPoint && (
                    <span
                      className="w-2 h-2 rounded-full mr-1.5 flex-shrink-0"
                      style={{ backgroundColor: bandColors.color }}
                    />
                  )}
                  <span className="truncate">{task.title}</span>
                  {isOngoing && (
                    <span className="ml-1.5 text-[10px] text-secondary flex-shrink-0">
                      →
                    </span>
                  )}
                  {totalChildren > 0 && (
                    <span className="ml-auto pl-2 text-[10px] tabular-nums text-secondary flex-shrink-0">
                      {completedChildren}/{totalChildren}
                    </span>
                  )}
                </div>

                {!isPoint && !isOngoing && (
                  <div
                    className="absolute right-0 top-0 bottom-0 w-2 hover:bg-gray-a5 cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                    onMouseDown={(e) =>
                      onBarMouseDown(
                        e,
                        task.id,
                        'end',
                        left,
                        width,
                        span.kind,
                        span.startKey,
                        span.endKey,
                        Boolean(task.startDate),
                        Boolean(task.targetDate)
                      )
                    }
                  >
                    <div className="w-0.5 h-4 bg-[var(--text-secondary)] rounded-full" />
                  </div>
                )}
              </div>
            );
          })}

          {/* Milestone markers */}
          {flattenedTasks.flatMap(({ task }, index) => {
            const top = bandBaseTop + index * bandVerticalSpacing;
            const milestoneColors = getColors(task.color || defaultColorHex);

            return task.children
              .filter((child) => child.targetDate && !child.startDate && !child.completed)
              .map((child) => {
                const targetKey = toDateKey(child.targetDate);
                if (!targetKey) return null;
                const milestoneLeft = dateKeyToX(targetKey, rangeStartKey, effectiveScale);

                return (
                  <button
                    key={child.id}
                    type="button"
                    aria-label={`Milestone: ${child.title}`}
                    className="absolute z-10 flex items-center justify-center rounded-full border border-subtle shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    style={{
                      left: `${milestoneLeft - 6}px`,
                      top: `${top + 30}px`,
                      width: '12px',
                      height: '12px',
                      backgroundColor: milestoneColors.color,
                    }}
                    title={child.title}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpenTask(child.id, task.id);
                    }}
                  />
                );
              });
          })}

          {/* Hover cursor line */}
          <div
            ref={hoverLineRef}
            className="absolute top-0 bottom-0 w-px bg-[var(--text-secondary)] pointer-events-none z-20"
            style={{ display: 'none', opacity: 0.15 }}
          />

          {/* Completed lane (fixed: absolute positioning without conflicting relative class) */}
          {completedCount > 0 && (
            <div
              className="absolute left-0 right-0"
              style={{ top: `${completedLaneTop}px`, height: `${completedLaneHeight}px` }}
              onClick={onToggleCompletedLane}
            >
              {!isCompletedLaneExpanded && (
                <>
                  {completedTasks.map((task) => {
                    const completedKey = toDateKey(task.completedAt) ?? toDateKey(task.updatedAt);
                    if (!completedKey) return null;
                    const left = dateKeyToX(completedKey, rangeStartKey, effectiveScale);
                    const completedColors = getColors(task.color || defaultColorHex);
                    return (
                      <div
                        key={`cm-${task.id}`}
                        className="absolute rounded-full"
                        style={{
                          left: `${left - 3}px`,
                          top: `${completedLaneHeight / 2 - 3}px`,
                          width: '6px',
                          height: '6px',
                          backgroundColor: completedColors.color60,
                        }}
                      />
                    );
                  })}
                  {completedMilestones.map(({ milestone, parentTask }) => {
                    const completedKey =
                      toDateKey(milestone.completedAt) ?? toDateKey(milestone.updatedAt);
                    if (!completedKey) return null;
                    const left = dateKeyToX(completedKey, rangeStartKey, effectiveScale);
                    const mColors = getColors(parentTask.color || defaultColorHex);
                    return (
                      <div
                        key={`cmm-${milestone.id}`}
                        className="absolute rounded-full opacity-70"
                        style={{
                          left: `${left - 2}px`,
                          top: `${completedLaneHeight / 2 - 2}px`,
                          width: '4px',
                          height: '4px',
                          backgroundColor: mColors.color,
                        }}
                      />
                    );
                  })}
                </>
              )}

              {isCompletedLaneExpanded && (
                <>
                  {completedPlacements.map(({ task, startKey, endKey, rowIndex }) => {
                    const left = dateKeyToX(startKey, rangeStartKey, effectiveScale);
                    const width = Math.max(
                      getSpanWidth(startKey, endKey, effectiveScale),
                      24
                    );
                    const expandedColors = getColors(task.color || defaultColorHex);
                    const top =
                      completedLanePadding +
                      rowIndex * (completedLaneBarHeight + completedLaneRowGap);
                    return (
                      <button
                        key={`cb-${task.id}`}
                        type="button"
                        aria-label={`Completed task: ${task.title}`}
                        className="absolute rounded-md border border-subtle hover:shadow-sm transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        style={{
                          left: `${left}px`,
                          top: `${top}px`,
                          width: `${width}px`,
                          height: `${completedLaneBarHeight}px`,
                          backgroundColor: expandedColors.color20,
                        }}
                        title={task.title}
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenTask(task.id);
                        }}
                      />
                    );
                  })}
                  {completedMilestones.map(({ milestone, parentTask }) => {
                    const completedKey =
                      toDateKey(milestone.completedAt) ?? toDateKey(milestone.updatedAt);
                    if (!completedKey) return null;
                    const left = dateKeyToX(completedKey, rangeStartKey, effectiveScale);
                    const emColors = getColors(parentTask.color || defaultColorHex);
                    const top = completedLaneHeight - completedLanePadding - 6;
                    return (
                      <button
                        key={`cmb-${milestone.id}`}
                        type="button"
                        aria-label={`Completed milestone: ${milestone.title}`}
                        className="absolute rounded-full border border-subtle shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                        style={{
                          left: `${left - 3}px`,
                          top: `${top}px`,
                          width: '6px',
                          height: '6px',
                          backgroundColor: emColors.color,
                        }}
                        title={milestone.title}
                        onClick={(event) => {
                          event.stopPropagation();
                          onOpenTask(milestone.id, parentTask.id);
                        }}
                      />
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
