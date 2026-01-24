'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { ZoomIn, ZoomOut, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/Button';
import { goalsApi } from '@/lib/api';
import { GoalWithMilestones } from '@/types/goals';

interface FlattenedGoal {
  goal: GoalWithMilestones;
  depth: number;
  hasChildren: boolean;
}

export function TimelineView() {
  const { getGoalsWithMilestones, refreshData } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectGoal } = useUI();
  const { filters, zoomLevel, zoomIn, zoomOut, adjustZoom } = useView();
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const [scrollToToday, setScrollToToday] = useState(true);
  const [dragging, setDragging] = useState<{ goalId: string; type: 'start' | 'end' | 'move'; initialX: number; initialLeft: number; initialWidth: number } | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [collapsedGoals, setCollapsedGoals] = useState<Set<string>>(new Set());
  const [isCompletedLaneExpanded, setIsCompletedLaneExpanded] = useState(false);
  
  const goals = getGoalsWithMilestones();
  
  const normalizedQuery = filters.searchQuery?.trim().toLowerCase();
  const matchesQuery = (value: string) => !normalizedQuery || value.toLowerCase().includes(normalizedQuery);
  
  // Apply filters (completed goals hidden from main lanes)
  const filteredGoals = goals.filter(goal => {
    if (goal.status === 'completed') {
      return false;
    }
    if (!matchesQuery(goal.title)) {
      return false;
    }
    return true;
  });

  const completedGoals = useMemo(
    () =>
      goals.filter(goal => goal.status === 'completed' && goal.actualEndDate && matchesQuery(goal.title)),
    [goals, normalizedQuery]
  );

  const completedMilestones = useMemo(
    () =>
      goals
        .flatMap(goal => goal.milestones.map(milestone => ({ milestone, goal })))
        .filter(({ milestone, goal }) => {
          if (milestone.status !== 'completed' || !milestone.completedDate) {
            return false;
          }
          return matchesQuery(milestone.title) || matchesQuery(goal.title);
        }),
    [goals, normalizedQuery]
  );

  const completedCount = completedGoals.length + completedMilestones.length;
  
  // Build children map for dependency hierarchy
  const childrenMap = useMemo(() => {
    const goalMap = new Map(filteredGoals.map(g => [g.id, g]));
    const map = new Map<string, string[]>();
    
    filteredGoals.forEach(goal => {
      if (goal.dependencies && goal.dependencies.length > 0) {
        goal.dependencies.forEach(parentId => {
          if (goalMap.has(parentId)) {
            const children = map.get(parentId) || [];
            children.push(goal.id);
            map.set(parentId, children);
          }
        });
      }
    });
    
    return map;
  }, [filteredGoals]);

  // Precompute total descendant counts for each goal (used for collapsed indicators)
  const descendantCountMap = useMemo(() => {
    const cache = new Map<string, number>();

    const countDescendants = (goalId: string, visited = new Set<string>()): number => {
      if (cache.has(goalId)) return cache.get(goalId)!;
      if (visited.has(goalId)) return 0; // break cycles
      visited.add(goalId);

      const children = childrenMap.get(goalId) || [];
      let count = children.length;

      for (const childId of children) {
        count += countDescendants(childId, visited);
      }

      cache.set(goalId, count);
      return count;
    };

    const map = new Map<string, number>();
    filteredGoals.forEach(goal => {
      map.set(goal.id, countDescendants(goal.id));
    });

    return map;
  }, [childrenMap, filteredGoals]);
  
  // Organize goals by dependency hierarchy
  const flattenedGoals = useMemo((): FlattenedGoal[] => {
    const goalMap = new Map(filteredGoals.map(g => [g.id, g]));
    const visited = new Set<string>();
    const result: FlattenedGoal[] = [];
    
    // Build set of goals that have parents
    const hasParent = new Set<string>();
    filteredGoals.forEach(goal => {
      if (goal.dependencies && goal.dependencies.length > 0) {
        goal.dependencies.forEach(parentId => {
          if (goalMap.has(parentId)) {
            hasParent.add(goal.id);
          }
        });
      }
    });

    // Helper: check if a goal has a collapsed ancestor in the dependency chain
    const hasCollapsedAncestor = (goalId: string, visitedChain = new Set<string>()): boolean => {
      if (visitedChain.has(goalId)) return false; // break cycles
      visitedChain.add(goalId);

      const goal = goalMap.get(goalId);
      if (!goal || !goal.dependencies || goal.dependencies.length === 0) return false;

      for (const parentId of goal.dependencies) {
        if (!goalMap.has(parentId)) continue;
        if (collapsedGoals.has(parentId)) return true;
        if (hasCollapsedAncestor(parentId, visitedChain)) return true;
      }

      return false;
    };
    
    // Recursive function to flatten the tree
    const addGoalAndChildren = (goalId: string, depth: number) => {
      if (visited.has(goalId)) return;
      visited.add(goalId);
      
      const goal = goalMap.get(goalId);
      if (!goal) return;
      
      const children = childrenMap.get(goalId) || [];
      result.push({ goal, depth, hasChildren: children.length > 0 });
      
      // Add children only if not collapsed
      if (!collapsedGoals.has(goalId)) {
        children.forEach(childId => {
          addGoalAndChildren(childId, depth + 1);
        });
      }
    };
    
    // Start with root goals (those without parents in the filtered set)
    filteredGoals.forEach(goal => {
      if (!hasParent.has(goal.id)) {
        addGoalAndChildren(goal.id, 0);
      }
    });
    
    // Add any remaining goals that weren't reached (e.g. circular dependencies),
    // but skip goals that are descendants of a collapsed parent so they stay hidden
    filteredGoals.forEach(goal => {
      if (!visited.has(goal.id) && !hasCollapsedAncestor(goal.id)) {
        addGoalAndChildren(goal.id, 0);
      }
    });
    
    return result;
  }, [filteredGoals, childrenMap, collapsedGoals]);
  
  const toggleCollapse = (goalId: string) => {
    setCollapsedGoals(prev => {
      const next = new Set(prev);
      if (next.has(goalId)) {
        next.delete(goalId);
      } else {
        next.add(goalId);
      }
      return next;
    });
  };
  
  // Calculate timeline bounds
  const { startDate, endDate, totalDays } = useMemo(() => {
    const allDates = [
      ...flattenedGoals.flatMap(({ goal: g }) => [
        new Date(g.startDate),
        new Date(g.targetDate),
        ...g.milestones.map(m => new Date(m.dueDate))
      ]),
      ...completedGoals.flatMap(goal => [
        new Date(goal.startDate),
        new Date(goal.actualEndDate as string),
      ]),
      ...completedMilestones.map(({ milestone }) => new Date(milestone.completedDate as string)),
    ];

    if (allDates.length === 0) {
      const today = new Date();
      const start = new Date(today);
      start.setMonth(start.getMonth() - 6);
      const end = new Date(today);
      end.setMonth(end.getMonth() + 6);
      
      return {
        startDate: start,
        endDate: end,
        totalDays: Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
      };
    }
    
    const minDate = new Date(Math.min(...allDates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...allDates.map(d => d.getTime())));
    
    // Add padding (10% on each side)
    const range = maxDate.getTime() - minDate.getTime();
    const padding = range * 0.1;
    
    const start = new Date(minDate.getTime() - padding);
    const end = new Date(maxDate.getTime() + padding);
    
    return {
      startDate: start,
      endDate: end,
      totalDays: Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
    };
  }, [flattenedGoals, completedGoals, completedMilestones]);
  
  // Calculate pixel positions
  const timelineWidth = totalDays * zoomLevel.scale;
  
  const getPosition = useCallback((date: Date): number => {
    const days = Math.ceil((date.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    return days * zoomLevel.scale;
  }, [startDate, zoomLevel.scale]);
  
  const getWidth = useCallback((start: Date, end: Date): number => {
    const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(days * zoomLevel.scale, 20); // Minimum 20px width
  }, [zoomLevel.scale]);
  
  // Convert pixel position back to date
  const getDateFromPosition = useCallback((position: number): Date => {
    const days = Math.round(position / zoomLevel.scale);
    return new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
  }, [startDate, zoomLevel.scale]);
  
  // Handle drag operations
  const handleMouseDown = (e: React.MouseEvent, goalId: string, type: 'start' | 'end' | 'move', left: number, width: number) => {
    e.stopPropagation();
    setDragStartPos({ x: e.clientX, y: e.clientY });
    setDragging({
      goalId,
      type,
      initialX: e.clientX,
      initialLeft: left,
      initialWidth: width,
    });
  };
  
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging) return;
    
    const deltaX = e.clientX - dragging.initialX;
    const goal = flattenedGoals.find(fg => fg.goal.id === dragging.goalId)?.goal;
    if (!goal) return;
    
    let newLeft = dragging.initialLeft;
    let newWidth = dragging.initialWidth;
    
    if (dragging.type === 'move') {
      newLeft = Math.max(0, dragging.initialLeft + deltaX);
    } else if (dragging.type === 'start') {
      newLeft = Math.max(0, dragging.initialLeft + deltaX);
      newWidth = Math.max(40, dragging.initialWidth - deltaX);
    } else if (dragging.type === 'end') {
      newWidth = Math.max(40, dragging.initialWidth + deltaX);
    }
    
    // Update the DOM directly for smooth dragging
    const barElement = document.querySelector(`[data-goal-id="${dragging.goalId}"]`) as HTMLElement;
    if (barElement) {
      barElement.style.left = `${newLeft}px`;
      barElement.style.width = `${newWidth}px`;
    }
  }, [dragging, filteredGoals]);
  
  const handleMouseUp = useCallback(async (e: MouseEvent) => {
    if (!dragging || !dragStartPos) {
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    // Calculate if this was a drag or just a click
    const deltaX = Math.abs(e.clientX - dragStartPos.x);
    const deltaY = Math.abs(e.clientY - dragStartPos.y);
    const wasDragged = deltaX > 3 || deltaY > 3; // Threshold of 3px

    // If it was just a click (not a drag), open the event fullscreen
    if (!wasDragged && dragging.type === 'move') {
      const goalItem = flattenedGoals.find(fg => fg.goal.id === dragging.goalId);
      if (goalItem) {
        selectGoal(goalItem.goal.id);
        openEventFullScreen(goalItem.goal.id);
      }
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    // Otherwise, handle the drag
    const goal = flattenedGoals.find(fg => fg.goal.id === dragging.goalId)?.goal;
    if (!goal) {
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    const barElement = document.querySelector(`[data-goal-id="${dragging.goalId}"]`) as HTMLElement;
    if (!barElement) {
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    const newLeft = parseFloat(barElement.style.left);
    const newWidth = parseFloat(barElement.style.width);

    const newStartDate = getDateFromPosition(newLeft);
    const newEndDate = getDateFromPosition(newLeft + newWidth);

    // Capture current scroll position before refreshing data
    const dateHeaderScrollLeft = containerRef.current?.scrollLeft || 0;
    const timelineContentScrollLeft = document.querySelector('[data-timeline-content]')?.scrollLeft || 0;
    const goalListScrollTop = document.querySelector('[data-goal-list]')?.scrollTop || 0;

    try {
      await goalsApi.update(goal.id, {
        startDate: newStartDate.toISOString(),
        targetDate: newEndDate.toISOString(),
      });
      await refreshData();

      // Restore scroll position after data refresh
      requestAnimationFrame(() => {
        if (containerRef.current) {
          containerRef.current.scrollLeft = dateHeaderScrollLeft;
        }
        const timelineContent = document.querySelector('[data-timeline-content]') as HTMLElement;
        if (timelineContent) {
          timelineContent.scrollLeft = timelineContentScrollLeft;
          timelineContent.scrollTop = goalListScrollTop;
        }
        const goalList = document.querySelector('[data-goal-list]') as HTMLElement;
        if (goalList) {
          goalList.scrollTop = goalListScrollTop;
        }
      });
    } catch (error) {
      console.error('Failed to update goal dates:', error);
      // Revert the visual change on error
      barElement.style.left = `${dragging.initialLeft}px`;
      barElement.style.width = `${dragging.initialWidth}px`;
    }

    setDragging(null);
    setDragStartPos(null);
  }, [dragging, dragStartPos, flattenedGoals, getDateFromPosition, refreshData, selectGoal, openEventFullScreen]);
  
  // Add global mouse event listeners for dragging
  useEffect(() => {
    if (dragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [dragging, handleMouseMove, handleMouseUp]);
  
  // Generate year and month structure for the timeline header
  const years = useMemo(() => {
    const result: {
      year: number;
      startPos: number;
      endPos: number;
    }[] = [];

    if (!startDate || !endDate) return result;

    let currentYear = startDate.getFullYear();
    const lastYear = endDate.getFullYear();

    while (currentYear <= lastYear) {
      const yearStart = new Date(currentYear, 0, 1);
      const yearEnd = new Date(currentYear + 1, 0, 1);

      const startPos = getPosition(yearStart);
      const endPos = getPosition(yearEnd);

      result.push({
        year: currentYear,
        startPos,
        endPos,
      });

      currentYear++;
    }

    return result;
  }, [startDate, endDate, getPosition]);

  const months = useMemo(() => {
    const result: {
      label: string;
      start: Date;
      end: Date;
      startPos: number;
      endPos: number;
      days: number[];
    }[] = [];

    if (!startDate || !endDate) return result;

    const current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const last = new Date(endDate.getFullYear(), endDate.getMonth(), 1);

    while (current <= last) {
      const monthStart = new Date(current);
      const monthEnd = new Date(current);
      monthEnd.setMonth(monthEnd.getMonth() + 1);

      const startPos = getPosition(monthStart);
      const endPos = getPosition(monthEnd);
      const monthWidth = endPos - startPos;

      const lastDayDate = new Date(monthEnd.getTime() - 1);
      const lastDay = lastDayDate.getDate();

      // Dynamically select which days to show based on available width
      // Each day label needs ~20px minimum
      const minPixelsPerLabel = 20;
      const maxLabels = Math.max(1, Math.floor(monthWidth / minPixelsPerLabel));
      
      let days: number[] = [];
      if (maxLabels >= 7) {
        // Show all: 1, 5, 10, 15, 20, 25, lastDay
        days = [1, 5, 10, 15, 20, 25].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 5) {
        // Show: 1, 10, 15, 20, lastDay
        days = [1, 10, 20].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 3) {
        // Show: 1, 15, lastDay
        days = [1, 15].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 2) {
        // Show: 1, lastDay
        days = [1, lastDay];
      } else {
        // Show only 1
        days = [1];
      }

      result.push({
        label: monthStart.toLocaleDateString('en-US', { month: 'short' }),
        start: monthStart,
        end: monthEnd,
        startPos,
        endPos,
        days,
      });

      current.setMonth(current.getMonth() + 1);
    }

    return result;
  }, [startDate, endDate, getPosition]);

  // Today marker position
  const todayPosition = getPosition(new Date());

  // Default color for events
  const defaultColor = '#3b82f6';

  const bandBaseTop = 12;
  const bandVerticalSpacing = 48;
  const goalRowHeight = 48;
  const addButtonHeight = 28;
  const addButtonTop = bandBaseTop + flattenedGoals.length * bandVerticalSpacing + 8;
  const completedLaneCollapsedHeight = 28;
  const completedLaneBarHeight = 20;
  const completedLaneRowGap = 6;
  const completedLanePadding = 8;

  const completedGoalRows = useMemo(() => {
    const sortedGoals = [...completedGoals].sort((a, b) => {
      const aStart = new Date(a.startDate).getTime();
      const bStart = new Date(b.startDate).getTime();
      return aStart - bStart;
    });

    const rows: { end: number }[] = [];
    const placements = sortedGoals.map(goal => {
      const start = new Date(goal.startDate).getTime();
      const end = new Date(goal.actualEndDate as string).getTime();
      let rowIndex = rows.findIndex(row => row.end <= start);
      if (rowIndex === -1) {
        rowIndex = rows.length;
        rows.push({ end });
      } else {
        rows[rowIndex].end = Math.max(rows[rowIndex].end, end);
      }
      return { goal, rowIndex };
    });

    return { placements, rowCount: rows.length };
  }, [completedGoals]);

  const completedLaneExpandedHeight = Math.max(
    completedLaneCollapsedHeight,
    completedGoalRows.rowCount > 0
      ? completedGoalRows.rowCount * completedLaneBarHeight +
          (completedGoalRows.rowCount - 1) * completedLaneRowGap +
          completedLanePadding * 2
      : completedLaneCollapsedHeight,
  );

  const completedLaneHeight = isCompletedLaneExpanded ? completedLaneExpandedHeight : completedLaneCollapsedHeight;
  const completedLaneSpacing = completedCount > 0 ? 12 : 0;
  const completedLaneTop = addButtonTop + addButtonHeight + completedLaneSpacing;

  const contentHeight = Math.max(
    260,
    completedLaneTop + (completedCount > 0 ? completedLaneHeight : 0) + 40
  );
  
  // Scroll to today on mount
  useEffect(() => {
    if (scrollToToday && containerRef.current && todayPosition > 0) {
      const scrollLeft = todayPosition - containerRef.current.clientWidth / 2;
      containerRef.current.scrollLeft = Math.max(0, scrollLeft);
    }
  }, [todayPosition, scrollToToday]);
  
  // Mark scroll as done after initial scroll completes
  useEffect(() => {
    if (scrollToToday) {
      const timer = setTimeout(() => setScrollToToday(false), 100);
      return () => clearTimeout(timer);
    }
  }, [scrollToToday]);
  
  const scrollToNow = () => {
    if (containerRef.current) {
      const scrollLeft = todayPosition - containerRef.current.clientWidth / 2;
      containerRef.current.scrollTo({ left: Math.max(0, scrollLeft), behavior: 'smooth' });
      // Also scroll the timeline content
      const timelineContent = document.querySelector('[data-timeline-content]') as HTMLElement;
      if (timelineContent) {
        timelineContent.scrollTo({ left: Math.max(0, scrollLeft), behavior: 'smooth' });
      }
    }
  };
  
  // Handle pinch-to-zoom (wheel events with ctrlKey on trackpad)
  const handleWheel = useCallback((e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      adjustZoom(e.deltaY);
    }
  }, [adjustZoom]);
  
  // Attach wheel listener for pinch-to-zoom
  useEffect(() => {
    const container = timelineContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        container.removeEventListener('wheel', handleWheel);
      };
    }
  }, [handleWheel]);
  
  // Left panel width
  const leftPanelWidth = 200;
  
  return (
    <div ref={timelineContainerRef} className="flex flex-col h-full">
      {/* Date header row - spans full width */}
      <div className="border-b border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] flex">
        {/* Empty space above left panel */}
        <div className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)]" style={{ width: `${leftPanelWidth}px` }} />
        
        {/* Date header - scrollable */}
        <div className="flex-1 overflow-hidden">
          <div 
            ref={containerRef}
            data-date-header
            className="h-20 overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            onScroll={(e) => {
              // Sync scroll with timeline content below
              const timelineContent = document.querySelector('[data-timeline-content]') as HTMLElement;
              if (timelineContent) {
                timelineContent.scrollLeft = e.currentTarget.scrollLeft;
              }
            }}
          >
            <div className="relative h-full" style={{ width: `${timelineWidth}px` }}>
              {/* Year swimlane */}
              {years.map((year) => {
                const width = Math.max(year.endPos - year.startPos, 120);

                return (
                  <div
                    key={year.year}
                    className="absolute top-1 h-5 px-3 flex items-center"
                    style={{ left: `${year.startPos}px`, width: `${width}px` }}
                  >
                    <span className="text-[11px] font-semibold tracking-wide text-[var(--theme-text-low)]">
                      {year.year}
                    </span>
                  </div>
                );
              })}

              {/* Month + day swimlane */}
              {months.map((month) => {
                const width = month.endPos - month.startPos;

                return (
                  <div
                    key={month.start.toISOString()}
                    className="absolute top-6 bottom-0 flex flex-col items-stretch"
                    style={{ left: `${month.startPos}px`, width: `${width}px` }}
                  >
                    <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-[var(--theme-text-default)] text-center w-full">
                      {month.label}
                    </span>
                    <div className="mt-2 flex justify-between text-[11px] text-[var(--theme-text-low)] w-full">
                      {month.days.map((day) => (
                        <span key={day}>{day}</span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      
      {/* Body: left goal buttons + right timeline bands (synced scrolling) */}
      <div className="flex min-h-0 overflow-hidden flex-1">
        {/* Left: goal buttons - vertically aligned with timeline rows */}
        <div
          className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] h-full"
          style={{ width: `${leftPanelWidth}px` }}
        >
          <div
            className="h-full overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            data-goal-list
            onScroll={(e) => {
              // Sync vertical scroll with timeline content
              const timelineContent = document.querySelector('[data-timeline-content]') as HTMLElement;
              if (timelineContent) {
                timelineContent.scrollTop = e.currentTarget.scrollTop;
              }
            }}
          >
            <div className="relative py-2" style={{ height: `${contentHeight}px`, minHeight: '100%' }}>
            {flattenedGoals.length === 0 ? (
              <div className="text-sm text-[var(--theme-text-low)] px-3 mt-2">
                No goals yet.
              </div>
            ) : (
              flattenedGoals.map(({ goal, depth, hasChildren }, index) => {
                const color = goal.color || defaultColor;
                const top = bandBaseTop + index * bandVerticalSpacing;
                const indent = depth * 16; // 16px indent per level
                const isCollapsed = collapsedGoals.has(goal.id);
                const hiddenDescendantCount = isCollapsed ? (descendantCountMap.get(goal.id) ?? 0) : 0;

                return (
                  <div
                    key={goal.id}
                    className="absolute w-full px-2 group/goal"
                    style={{ top: `${top}px`, height: `${goalRowHeight - 8}px`, width: `${leftPanelWidth}px` }}
                  >
                    <div 
                      className="h-full bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] border border-[var(--theme-border-neutral-default)] rounded-lg px-2 flex items-center gap-2 text-left transition-colors cursor-pointer"
                      style={{ marginLeft: `${indent}px` }}
                      onClick={() => {
                        selectGoal(goal.id);
                        openEventFullScreen(goal.id);
                      }}
                    >
                      <div className="relative w-4 h-4 flex-shrink-0">
                        <div
                          className={`absolute inset-0 rounded transition-opacity ${hasChildren ? 'group-hover/goal:opacity-0' : ''}`}
                          style={{ backgroundColor: color }}
                        />
                        {hasChildren && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCollapse(goal.id);
                            }}
                            className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/goal:opacity-100 transition-opacity text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
                          >
                            {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                          </button>
                        )}
                      </div>
                      <p className="text-xs font-medium text-[var(--theme-text-default)] truncate">
                        {goal.title}
                      </p>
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
            
            {/* Add button at bottom */}
            <div 
              className="absolute px-3"
              style={{ top: `${addButtonTop}px` }}
            >
              <button
                type="button"
                onClick={() => openAddEventModal()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--theme-border-neutral-default)] px-2.5 py-1 text-xs font-medium text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] hover:border-[var(--theme-border-neutral-high)] transition-colors"
              >
                <span className="text-sm leading-none">+</span>
                <span>Add</span>
              </button>
            </div>

            {/* Completed lane label */}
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
                  onClick={() => setIsCompletedLaneExpanded(prev => !prev)}
                  className="w-full h-full px-2 flex items-center gap-2 text-left text-xs font-medium text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] transition-colors"
                >
                  <div className="w-4 h-4 flex items-center justify-center">
                    {isCompletedLaneExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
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

        {/* Right: timeline bands */}
        <div className="flex-1 overflow-hidden">
          <div 
            className="h-full overflow-auto [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            data-timeline-content
            onScroll={(e) => {
              // Sync horizontal scroll with date header
              const dateHeader = document.querySelector('[data-date-header]') as HTMLElement;
              if (dateHeader) {
                dateHeader.scrollLeft = e.currentTarget.scrollLeft;
              }
              // Sync vertical scroll with goal list
              const goalList = document.querySelector('[data-goal-list]') as HTMLElement;
              if (goalList) {
                goalList.scrollTop = e.currentTarget.scrollTop;
              }
            }}
          >
            <div
              className="relative"
              style={{
                width: `${timelineWidth}px`,
                height: `${contentHeight}px`,
              }}
            >
              {/* Month separator lines */}
              {months.map((month) => (
                <div
                  key={`month-separator-${month.start.toISOString()}`}
                  className="absolute top-0 bottom-0 w-px bg-[var(--theme-border-neutral-low)] opacity-30"
                  style={{ left: `${month.startPos}px` }}
                />
              ))}

              {/* Today marker */}
              {todayPosition >= 0 && todayPosition <= timelineWidth && (
                <>
                  <div
                    className="absolute -top-1"
                    style={{ left: `${todayPosition - 8}px` }}
                  >
                    <div className="w-4 h-4 bg-emerald-500 rotate-45 rounded-[2px] shadow-sm" />
                  </div>
                  <div
                    className="absolute top-4 bottom-4 w-px bg-emerald-500/40"
                    style={{ left: `${todayPosition}px` }}
                  />
                </>
              )}

              {/* Goal bands */}
              {flattenedGoals.map(({ goal, depth }, index) => {
                const start = new Date(goal.startDate);
                const end = new Date(goal.targetDate);
                const left = getPosition(start);
                const width = getWidth(start, end);
                const top = bandBaseTop + index * bandVerticalSpacing;

                const color = goal.color || defaultColor;
                
                const isDraggingThis = dragging?.goalId === goal.id;
                const barHeight = depth > 0 ? 32 : 40; // Smaller height for nested items
                const topOffset = depth > 0 ? 4 : 0; // Slight offset for nested items

                return (
                  <div
                    key={goal.id}
                    data-goal-id={goal.id}
                    title={goal.title}
                    className={`absolute rounded-lg shadow-sm border border-[var(--theme-border-neutral-low)] flex items-center text-sm font-medium text-[var(--theme-text-default)] overflow-hidden group ${
                      isDraggingThis ? 'cursor-grabbing shadow-lg' : 'cursor-grab hover:shadow-md'
                    } transition-shadow`}
                    style={{
                      left: `${left}px`,
                      top: `${top + topOffset}px`,
                      width: `${Math.max(width, 48)}px`,
                      height: `${barHeight}px`,
                      backgroundColor: `${color}33`,
                    }}
                  >
                    {/* Left resize handle */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-2 hover:bg-[var(--theme-background-neutral-pressed)] cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      onMouseDown={(e) => handleMouseDown(e, goal.id, 'start', left, width)}
                      title="Drag to change start date"
                    >
                      <div className="w-0.5 h-4 bg-[var(--theme-text-low)] rounded-full" />
                    </div>
                    
                    {/* Main content - draggable area */}
                    <div
                      className="flex-1 px-3 flex items-center min-w-0"
                      onMouseDown={(e) => handleMouseDown(e, goal.id, 'move', left, width)}
                    >
                      <span className="truncate">{goal.title}</span>
                    </div>
                    
                    {/* Right resize handle */}
                    <div
                      className="absolute right-0 top-0 bottom-0 w-2 hover:bg-[var(--theme-background-neutral-pressed)] cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      onMouseDown={(e) => handleMouseDown(e, goal.id, 'end', left, width)}
                      title="Drag to change end date"
                    >
                      <div className="w-0.5 h-4 bg-[var(--theme-text-low)] rounded-full" />
                    </div>
                  </div>
                );
              })}

              {/* Milestone markers */}
              {flattenedGoals.flatMap(({ goal }, index) => {
                const top = bandBaseTop + index * bandVerticalSpacing;
                const color = goal.color || defaultColor;

                return goal.milestones
                  .filter(milestone => milestone.status !== 'completed')
                  .map(milestone => {
                    const milestoneLeft = getPosition(new Date(milestone.dueDate));
                    const isCompleted = milestone.status === 'completed';

                    return (
                      <button
                        key={milestone.id}
                        type="button"
                        className="absolute z-10 flex items-center justify-center rounded-full border border-[var(--theme-border-neutral-low)] shadow-sm"
                        style={{
                          left: `${milestoneLeft - 6}px`,
                          top: `${top + 30}px`,
                          width: '12px',
                          height: '12px',
                          backgroundColor: isCompleted ? '#10b981' : color,
                        }}
                        title={milestone.title}
                        onClick={(event) => {
                          event.stopPropagation();
                          openEventFullScreen(milestone.id, 'milestone', goal.id);
                        }}
                      />
                    );
                  });
              })}

              {/* Completed lane */}
              {completedCount > 0 && (
                <div
                  className="absolute left-0 right-0 relative"
                  style={{ top: `${completedLaneTop}px`, height: `${completedLaneHeight}px` }}
                  onClick={() => setIsCompletedLaneExpanded(prev => !prev)}
                >
                  {/* Collapsed markers */}
                  {!isCompletedLaneExpanded && (
                    <>
                      {completedGoals.map(goal => {
                        const completedAt = new Date(goal.actualEndDate as string);
                        const left = getPosition(completedAt);
                        const color = goal.color || defaultColor;

                        return (
                          <div
                            key={`completed-goal-marker-${goal.id}`}
                            className="absolute rounded-full"
                            style={{
                              left: `${left - 3}px`,
                              top: `${completedLaneHeight / 2 - 3}px`,
                              width: '6px',
                              height: '6px',
                              backgroundColor: `${color}99`,
                            }}
                          />
                        );
                      })}
                      {completedMilestones.map(({ milestone, goal }) => {
                        const completedAt = new Date(milestone.completedDate as string);
                        const left = getPosition(completedAt);
                        const color = goal.color || defaultColor;

                        return (
                          <div
                            key={`completed-milestone-marker-${milestone.id}`}
                            className="absolute rounded-full opacity-70"
                            style={{
                              left: `${left - 2}px`,
                              top: `${completedLaneHeight / 2 - 2}px`,
                              width: '4px',
                              height: '4px',
                              backgroundColor: color,
                            }}
                          />
                        );
                      })}
                    </>
                  )}

                  {/* Expanded goal bars */}
                  {isCompletedLaneExpanded && (
                    <>
                      {completedGoalRows.placements.map(({ goal, rowIndex }) => {
                        const start = new Date(goal.startDate);
                        const end = new Date(goal.actualEndDate as string);
                        const left = getPosition(start);
                        const width = getWidth(start, end);
                        const color = goal.color || defaultColor;
                        const top =
                          completedLanePadding +
                          rowIndex * (completedLaneBarHeight + completedLaneRowGap);

                        return (
                          <button
                            key={`completed-goal-bar-${goal.id}`}
                            type="button"
                            className="absolute rounded-md border border-[var(--theme-border-neutral-low)] hover:shadow-sm transition-shadow"
                            style={{
                              left: `${left}px`,
                              top: `${top}px`,
                              width: `${Math.max(width, 24)}px`,
                              height: `${completedLaneBarHeight}px`,
                              backgroundColor: `${color}33`,
                            }}
                            title={goal.title}
                            onClick={(event) => {
                              event.stopPropagation();
                              selectGoal(goal.id);
                              openEventFullScreen(goal.id);
                            }}
                          />
                        );
                      })}
                      {completedMilestones.map(({ milestone, goal }) => {
                        const completedAt = new Date(milestone.completedDate as string);
                        const left = getPosition(completedAt);
                        const color = goal.color || defaultColor;
                        const top = completedLaneHeight - completedLanePadding - 6;

                        return (
                          <button
                            key={`completed-milestone-marker-${milestone.id}`}
                            type="button"
                            className="absolute rounded-full border border-[var(--theme-border-neutral-low)] shadow-sm"
                            style={{
                              left: `${left - 3}px`,
                              top: `${top}px`,
                              width: '6px',
                              height: '6px',
                              backgroundColor: color,
                            }}
                            title={milestone.title}
                            onClick={(event) => {
                              event.stopPropagation();
                              openEventFullScreen(milestone.id, 'milestone', goal.id);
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
      </div>

      {/* Bottom controls */}
      <div className="flex items-center justify-center gap-3 px-4 py-3 bg-[var(--theme-elevation-low)] border-t border-[var(--theme-border-neutral-default)]">
        <div className="flex items-center gap-2">
          <Button
            onClick={zoomOut}
            kind="icon-button"
            size="small"
            variant="secondary"
            className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
            title="Zoom out"
            htmlType="button"
            icon={<ZoomOut size={14} />}
            aria-label="Zoom out"
          />
          <span className="text-xs text-[var(--theme-text-low)] min-w-[60px] text-center">
            {zoomLevel.label}
          </span>
          <Button
            onClick={zoomIn}
            kind="icon-button"
            size="small"
            variant="secondary"
            className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
            title="Zoom in"
            htmlType="button"
            icon={<ZoomIn size={14} />}
            aria-label="Zoom in"
          />
        </div>
        <div className="w-px h-4 bg-[var(--theme-border-neutral-default)]" />
        <Button
          onClick={scrollToNow}
          variant="secondary"
          size="small"
          className="px-3 py-1.5 text-xs border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors font-medium"
          htmlType="button"
        >
          Go to Today
        </Button>
      </div>
    </div>
  );
}
