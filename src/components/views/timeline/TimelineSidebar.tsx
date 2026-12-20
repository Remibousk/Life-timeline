'use client';

import { memo, RefObject } from 'react';
import { ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { Badge, Button } from '@remos/ui';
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
      className="h-full flex-shrink-0 border-r border-subtle bg-gray-2"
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
            <div className="mt-2 px-3 text-sm text-secondary">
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
                    className="flex h-full items-center gap-2 rounded border border-subtle bg-surface px-2 text-left transition-colors hover:bg-surface-hover"
                    style={{ marginLeft: `${indent}px` }}
                  >
                    <div className="relative w-4 h-4 flex-shrink-0">
                      <div
                        className={`absolute inset-0 rounded transition-opacity ${
                          hasChildren ? 'group-hover/task:opacity-0 group-focus-within/task:opacity-0' : ''
                        }`}
                        style={{ backgroundColor: themeColors.color }}
                      />
                      {hasChildren && (
                        <button
                          type="button"
                          aria-label={isCollapsed ? 'Expand dependencies' : 'Collapse dependencies'}
                          aria-expanded={!isCollapsed}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleCollapse(task.id);
                          }}
                          className="absolute inset-0 flex items-center justify-center rounded text-secondary opacity-0 transition-opacity hover:text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus group-hover/task:opacity-100"
                        >
                          {isCollapsed ? <ChevronRight aria-hidden size={14} /> : <ChevronDown aria-hidden size={14} />}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTask(task.id)}
                      className="flex min-w-0 flex-1 items-center gap-2 rounded py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      <span className="truncate text-xs font-medium text-primary">
                        {task.title}
                      </span>
                      {childCount > 0 && !isCollapsed && (
                        <span className="ml-auto flex-shrink-0 text-[10px] tabular-nums text-secondary">
                          {completedChildCount}/{childCount}
                        </span>
                      )}
                      {isCollapsed && hiddenDescendantCount > 0 && (
                        <Badge variant="neutral" size="sm" className="ml-auto">
                          +{hiddenDescendantCount}
                        </Badge>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}

          <div className="absolute px-3" style={{ top: `${addButtonTop}px` }}>
            <Button variant="outline" size="sm" className="h-7 rounded-full px-2.5 text-xs" onClick={onAddEvent}>
              <Plus aria-hidden className="size-3.5" />
              Add
            </Button>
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
                aria-expanded={isCompletedLaneExpanded}
                className="flex h-full w-full items-center gap-2 rounded px-2 text-left text-xs font-medium text-secondary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  {isCompletedLaneExpanded ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </div>
                <span>Completed</span>
                <span className="ml-auto text-[10px] tabular-nums text-secondary">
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
