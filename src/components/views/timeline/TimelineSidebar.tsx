'use client';

import { memo, RefObject } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { FlattenedTask } from './timelineUtils';

interface ThemeColorSet {
  color: string;
  color20: string;
  color60: string;
}

interface TimelineSidebarProps {
  leftPanelWidth: number;
  contentHeight: number;
  bandBaseTop: number;
  bandVerticalSpacing: number;
  taskRowHeight: number;
  addButtonTop: number;
  completedLaneTop: number;
  completedLaneCollapsedHeight: number;
  completedCount: number;
  isCompletedLaneExpanded: boolean;
  flattenedTasks: FlattenedTask[];
  collapsedTasks: Set<string>;
  descendantCountMap: Map<string, number>;
  defaultColorHex: string;
  getColors: (hex: string) => ThemeColorSet;
  taskListRef: RefObject<HTMLDivElement | null>;
  onListScroll: (scrollTop: number) => void;
  onSelectTask: (taskId: string) => void;
  onToggleCollapse: (taskId: string) => void;
  onAddEvent: () => void;
  onToggleCompletedLane: () => void;
}

export const TimelineSidebar = memo(function TimelineSidebar({
  leftPanelWidth,
  contentHeight,
  bandBaseTop,
  bandVerticalSpacing,
  taskRowHeight,
  addButtonTop,
  completedLaneTop,
  completedLaneCollapsedHeight,
  completedCount,
  isCompletedLaneExpanded,
  flattenedTasks,
  collapsedTasks,
  descendantCountMap,
  defaultColorHex,
  getColors,
  taskListRef,
  onListScroll,
  onSelectTask,
  onToggleCollapse,
  onAddEvent,
  onToggleCompletedLane,
}: TimelineSidebarProps) {
  return (
    <div
      className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] h-full"
      style={{ width: `${leftPanelWidth}px` }}
    >
      <div
        ref={taskListRef}
        className="h-full overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:hidden"
        style={{ scrollbarWidth: 'none' }}
        data-task-list
        onScroll={(e) => onListScroll(e.currentTarget.scrollTop)}
      >
        <div
          className="relative py-2"
          style={{ height: `${contentHeight}px`, minHeight: '100%' }}
        >
          {flattenedTasks.length === 0 ? (
            <div className="text-sm text-[var(--theme-text-low)] px-3 mt-2">
              No tasks yet.
            </div>
          ) : (
            flattenedTasks.map(({ task, depth, hasChildren }, index) => {
              const themeColors = getColors(task.color || defaultColorHex);
              const top = bandBaseTop + index * bandVerticalSpacing;
              const indent = depth * 16;
              const isCollapsed = collapsedTasks.has(task.id);
              const hiddenDescendantCount = isCollapsed
                ? descendantCountMap.get(task.id) ?? 0
                : 0;
              const childCount = task.children.length;
              const completedChildCount = task.children.filter((c) => c.completed).length;

              return (
                <div
                  key={task.id}
                  className="absolute w-full px-2 group/task"
                  style={{
                    top: `${top}px`,
                    height: `${taskRowHeight - 8}px`,
                    width: `${leftPanelWidth}px`,
                  }}
                >
                  <div
                    className="h-full bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] border border-[var(--theme-border-neutral-default)] rounded-lg px-2 flex items-center gap-2 text-left transition-colors cursor-pointer"
                    style={{ marginLeft: `${indent}px` }}
                    onClick={() => onSelectTask(task.id)}
                  >
                    <div className="relative w-4 h-4 flex-shrink-0">
                      <div
                        className={`absolute inset-0 rounded transition-opacity ${
                          hasChildren ? 'group-hover/task:opacity-0' : ''
                        }`}
                        style={{ backgroundColor: themeColors.color }}
                      />
                      {hasChildren && (
                        <button
                          type="button"
                          aria-label={isCollapsed ? 'Expand dependencies' : 'Collapse dependencies'}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleCollapse(task.id);
                          }}
                          className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/task:opacity-100 transition-opacity text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
                        >
                          {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[var(--theme-text-default)] truncate">
                      {task.title}
                    </p>
                    {childCount > 0 && !isCollapsed && (
                      <span className="ml-auto text-[10px] tabular-nums text-[var(--theme-text-low)] flex-shrink-0">
                        {completedChildCount}/{childCount}
                      </span>
                    )}
                    {isCollapsed && hiddenDescendantCount > 0 && (
                      <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-low)] flex-shrink-0">
                        +{hiddenDescendantCount}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}

          <div className="absolute px-3" style={{ top: `${addButtonTop}px` }}>
            <button
              type="button"
              onClick={onAddEvent}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border-neutral-default)] px-2.5 py-1 text-xs font-medium text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] hover:border-[var(--theme-border-neutral-high)] transition-colors"
            >
              <span className="text-sm leading-none">+</span>
              <span>Add</span>
            </button>
          </div>

          {completedCount > 0 && (
            <div
              className="absolute w-full px-2"
              style={{
                top: `${completedLaneTop}px`,
                height: `${completedLaneCollapsedHeight}px`,
                width: `${leftPanelWidth}px`,
              }}
            >
              <button
                type="button"
                onClick={onToggleCompletedLane}
                className="w-full h-full px-2 flex items-center gap-2 text-left text-xs font-medium text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] transition-colors"
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  {isCompletedLaneExpanded ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </div>
                <span>Completed</span>
                <span className="ml-auto text-[10px] text-[var(--theme-text-low)]">
                  {completedCount}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
