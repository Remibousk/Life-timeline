'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { ZoomIn, ZoomOut, ChevronDown, ChevronRight } from 'lucide-react';
import { useMemo, useRef, useEffect, useState, useCallback, useLayoutEffect, memo } from 'react';
import { Button } from '@/components/Button';
import { getThemeColorFromHex } from '@/components/ColorPicker';
import { tasksApi } from '@/lib/api';
import { TaskWithChildren } from '@/types/goals';

interface FlattenedTask {
  task: TaskWithChildren;
  depth: number;
  hasChildren: boolean;
}

// --- Memoized sub-component: bottom controls ---

const TimelineControls = memo(function TimelineControls({
  zoomLabel,
  onZoomIn,
  onZoomOut,
  onScrollToNow,
}: {
  zoomLabel: string;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onScrollToNow: () => void;
}) {
  return (
    <div className="flex items-center justify-center gap-3 px-4 py-3 bg-[var(--theme-elevation-low)] border-t border-[var(--theme-border-neutral-default)]">
      <div className="flex items-center gap-2">
        <Button onClick={onZoomOut} kind="icon-button" size="small" variant="secondary" className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors" title="Zoom out" htmlType="button" icon={<ZoomOut size={14} />} aria-label="Zoom out" />
        <span className="text-xs text-[var(--theme-text-low)] min-w-[60px] text-center">{zoomLabel}</span>
        <Button onClick={onZoomIn} kind="icon-button" size="small" variant="secondary" className="p-1.5 border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors" title="Zoom in" htmlType="button" icon={<ZoomIn size={14} />} aria-label="Zoom in" />
      </div>
      <div className="w-px h-4 bg-[var(--theme-border-neutral-default)]" />
      <Button onClick={onScrollToNow} variant="secondary" size="small" className="px-3 py-1.5 text-xs border border-[var(--theme-border-neutral-default)] rounded-md hover:bg-[var(--theme-background-neutral-hover)] transition-colors font-medium" htmlType="button">
        Go to Today
      </Button>
    </div>
  );
});

// --- Main component ---

export function TimelineView() {
  const { getTimelineTasks, refreshData } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectTask } = useUI();
  const { filters, zoomLevel, zoomIn, zoomOut, adjustZoom } = useView();

  // Scroll container refs (ref-based sync replaces querySelector)
  const dateHeaderRef = useRef<HTMLDivElement>(null);
  const taskListRef = useRef<HTMLDivElement>(null);
  const timelineContentRef = useRef<HTMLDivElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);

  // Hover cursor refs (direct DOM updates, no React state re-renders)
  const hoverLineRef = useRef<HTMLDivElement>(null);
  const hoverHeaderLineRef = useRef<HTMLDivElement>(null);
  const hoverDateContainerRef = useRef<HTMLDivElement>(null);
  const hoverDateRef = useRef<HTMLSpanElement>(null);
  const hoverXRef = useRef<number>(0);

  // Prevents canvas onClick from firing after a drag completes
  const recentDragRef = useRef(false);

  // Zoom-toward-cursor anchor
  const zoomAnchorRef = useRef<{
    scrollLeft: number;
    mouseX: number;
    prevScale: number;
  } | null>(null);

  const [scrollToToday, setScrollToToday] = useState(true);
  const [dragging, setDragging] = useState<{
    taskId: string;
    type: 'start' | 'end' | 'move';
    initialX: number;
    initialLeft: number;
    initialWidth: number;
  } | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [collapsedTasks, setCollapsedTasks] = useState<Set<string>>(new Set());
  const [isCompletedLaneExpanded, setIsCompletedLaneExpanded] = useState(false);

  // Hide hover cursor when drag starts
  useEffect(() => {
    if (dragging) {
      if (hoverLineRef.current) hoverLineRef.current.style.display = 'none';
      if (hoverHeaderLineRef.current) hoverHeaderLineRef.current.style.display = 'none';
      if (hoverDateContainerRef.current) hoverDateContainerRef.current.style.display = 'none';
    }
  }, [dragging]);

  const timelineTasks = getTimelineTasks();

  const normalizedQuery = filters.searchQuery?.trim().toLowerCase();
  const matchesQuery = (value: string) => !normalizedQuery || value.toLowerCase().includes(normalizedQuery);

  const filteredTasks = timelineTasks.filter(task => {
    if (task.completed) return false;
    if (!matchesQuery(task.title)) return false;
    return true;
  });

  const completedTasks = useMemo(
    () => timelineTasks.filter(task => task.completed && task.completedAt && matchesQuery(task.title)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timelineTasks, normalizedQuery]
  );

  const completedMilestones = useMemo(
    () =>
      timelineTasks
        .flatMap(task => task.children
          .filter(child => child.targetDate && !child.startDate)
          .map(child => ({ milestone: child, parentTask: task })))
        .filter(({ milestone }) => milestone.completed && milestone.completedAt && matchesQuery(milestone.title)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timelineTasks, normalizedQuery]
  );

  const completedCount = completedTasks.length + completedMilestones.length;

  const childrenMap = useMemo(() => {
    const taskMap = new Map(filteredTasks.map(t => [t.id, t]));
    const map = new Map<string, string[]>();

    filteredTasks.forEach(task => {
      if (task.dependencies && task.dependencies.length > 0) {
        task.dependencies.forEach(parentId => {
          if (taskMap.has(parentId)) {
            const children = map.get(parentId) || [];
            children.push(task.id);
            map.set(parentId, children);
          }
        });
      }
    });

    return map;
  }, [filteredTasks]);

  const descendantCountMap = useMemo(() => {
    const cache = new Map<string, number>();

    const countDescendants = (taskId: string, visited = new Set<string>()): number => {
      if (cache.has(taskId)) return cache.get(taskId)!;
      if (visited.has(taskId)) return 0;
      visited.add(taskId);

      const children = childrenMap.get(taskId) || [];
      let count = children.length;

      for (const childId of children) {
        count += countDescendants(childId, visited);
      }

      cache.set(taskId, count);
      return count;
    };

    const map = new Map<string, number>();
    filteredTasks.forEach(task => {
      map.set(task.id, countDescendants(task.id));
    });

    return map;
  }, [childrenMap, filteredTasks]);

  const flattenedTasks = useMemo((): FlattenedTask[] => {
    const taskMap = new Map(filteredTasks.map(t => [t.id, t]));
    const visited = new Set<string>();
    const result: FlattenedTask[] = [];

    const hasParent = new Set<string>();
    filteredTasks.forEach(task => {
      if (task.dependencies && task.dependencies.length > 0) {
        task.dependencies.forEach(parentId => {
          if (taskMap.has(parentId)) {
            hasParent.add(task.id);
          }
        });
      }
    });

    const hasCollapsedAncestor = (taskId: string, visitedChain = new Set<string>()): boolean => {
      if (visitedChain.has(taskId)) return false;
      visitedChain.add(taskId);

      const task = taskMap.get(taskId);
      if (!task || !task.dependencies || task.dependencies.length === 0) return false;

      for (const parentId of task.dependencies) {
        if (!taskMap.has(parentId)) continue;
        if (collapsedTasks.has(parentId)) return true;
        if (hasCollapsedAncestor(parentId, visitedChain)) return true;
      }

      return false;
    };

    const addTaskAndChildren = (taskId: string, depth: number) => {
      if (visited.has(taskId)) return;
      visited.add(taskId);

      const task = taskMap.get(taskId);
      if (!task) return;

      const children = childrenMap.get(taskId) || [];
      result.push({ task, depth, hasChildren: children.length > 0 });

      if (!collapsedTasks.has(taskId)) {
        children.forEach(childId => {
          addTaskAndChildren(childId, depth + 1);
        });
      }
    };

    filteredTasks.forEach(task => {
      if (!hasParent.has(task.id)) {
        addTaskAndChildren(task.id, 0);
      }
    });

    filteredTasks.forEach(task => {
      if (!visited.has(task.id) && !hasCollapsedAncestor(task.id)) {
        addTaskAndChildren(task.id, 0);
      }
    });

    return result;
  }, [filteredTasks, childrenMap, collapsedTasks]);

  const toggleCollapse = useCallback((taskId: string) => {
    setCollapsedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  const { startDate, endDate, totalDays } = useMemo(() => {
    const allDates = [
      ...flattenedTasks.flatMap(({ task: t }) => [
        new Date(t.startDate!),
        new Date(t.targetDate!),
        ...t.children
          .filter(c => c.targetDate)
          .map(c => new Date(c.targetDate!))
      ]),
      ...completedTasks.flatMap(task => [
        new Date(task.startDate!),
        new Date(task.completedAt!),
      ]),
      ...completedMilestones.map(({ milestone }) => new Date(milestone.completedAt!)),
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

    const range = maxDate.getTime() - minDate.getTime();
    const padding = range * 0.1;

    const start = new Date(minDate.getTime() - padding);
    const end = new Date(maxDate.getTime() + padding);

    return {
      startDate: start,
      endDate: end,
      totalDays: Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)),
    };
  }, [flattenedTasks, completedTasks, completedMilestones]);

  const timelineWidth = totalDays * zoomLevel.scale;

  const getPosition = useCallback((date: Date): number => {
    const days = Math.ceil((date.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    return days * zoomLevel.scale;
  }, [startDate, zoomLevel.scale]);

  const getWidth = useCallback((start: Date, end: Date): number => {
    const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(days * zoomLevel.scale, 20);
  }, [zoomLevel.scale]);

  const getDateFromPosition = useCallback((position: number): Date => {
    const days = Math.round(position / zoomLevel.scale);
    return new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
  }, [startDate, zoomLevel.scale]);

  // --- Drag handlers ---

  const handleMouseDown = (e: React.MouseEvent, taskId: string, type: 'start' | 'end' | 'move', left: number, width: number) => {
    e.stopPropagation();
    setDragStartPos({ x: e.clientX, y: e.clientY });
    setDragging({
      taskId,
      type,
      initialX: e.clientX,
      initialLeft: left,
      initialWidth: width,
    });
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragging) return;

    const deltaX = e.clientX - dragging.initialX;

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

    const barElement = document.querySelector(`[data-task-id="${dragging.taskId}"]`) as HTMLElement;
    if (barElement) {
      barElement.style.left = `${newLeft}px`;
      barElement.style.width = `${newWidth}px`;
    }
  }, [dragging]);

  const handleMouseUp = useCallback(async (e: MouseEvent) => {
    if (!dragging || !dragStartPos) {
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    // Suppress the click event that fires after mouseup on the canvas
    recentDragRef.current = true;
    setTimeout(() => { recentDragRef.current = false; }, 0);

    const deltaX = Math.abs(e.clientX - dragStartPos.x);
    const deltaY = Math.abs(e.clientY - dragStartPos.y);
    const wasDragged = deltaX > 3 || deltaY > 3;

    if (!wasDragged && dragging.type === 'move') {
      const taskItem = flattenedTasks.find(ft => ft.task.id === dragging.taskId);
      if (taskItem) {
        selectTask(taskItem.task.id);
        openEventFullScreen(taskItem.task.id);
      }
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    const barElement = document.querySelector(`[data-task-id="${dragging.taskId}"]`) as HTMLElement;
    if (!barElement) {
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    const newLeft = parseFloat(barElement.style.left);
    const newWidth = parseFloat(barElement.style.width);

    const newStartDate = getDateFromPosition(newLeft);
    const newEndDate = getDateFromPosition(newLeft + newWidth);

    const savedHeaderScroll = dateHeaderRef.current?.scrollLeft || 0;
    const savedContentScroll = timelineContentRef.current?.scrollLeft || 0;
    const savedVerticalScroll = taskListRef.current?.scrollTop || 0;

    try {
      await tasksApi.update(dragging.taskId, {
        startDate: newStartDate.toISOString(),
        targetDate: newEndDate.toISOString(),
      });
      await refreshData();

      requestAnimationFrame(() => {
        if (dateHeaderRef.current) dateHeaderRef.current.scrollLeft = savedHeaderScroll;
        if (timelineContentRef.current) {
          timelineContentRef.current.scrollLeft = savedContentScroll;
          timelineContentRef.current.scrollTop = savedVerticalScroll;
        }
        if (taskListRef.current) taskListRef.current.scrollTop = savedVerticalScroll;
      });
    } catch (error) {
      console.error('Failed to update task dates:', error);
      barElement.style.left = `${dragging.initialLeft}px`;
      barElement.style.width = `${dragging.initialWidth}px`;
    }

    setDragging(null);
    setDragStartPos(null);
  }, [dragging, dragStartPos, flattenedTasks, getDateFromPosition, refreshData, selectTask, openEventFullScreen]);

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

  // --- Date header computations ---

  const years = useMemo(() => {
    const result: { year: number; startPos: number; endPos: number }[] = [];
    if (!startDate || !endDate) return result;

    let currentYear = startDate.getFullYear();
    const lastYear = endDate.getFullYear();

    while (currentYear <= lastYear) {
      const yearStart = new Date(currentYear, 0, 1);
      const yearEnd = new Date(currentYear + 1, 0, 1);
      result.push({ year: currentYear, startPos: getPosition(yearStart), endPos: getPosition(yearEnd) });
      currentYear++;
    }
    return result;
  }, [startDate, endDate, getPosition]);

  const months = useMemo(() => {
    const result: { label: string; start: Date; end: Date; startPos: number; endPos: number; days: number[] }[] = [];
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

      const minPixelsPerLabel = 20;
      const maxLabels = Math.max(1, Math.floor(monthWidth / minPixelsPerLabel));

      let days: number[] = [];
      if (maxLabels >= 7) {
        days = [1, 5, 10, 15, 20, 25].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 5) {
        days = [1, 10, 20].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 3) {
        days = [1, 15].filter(d => d < lastDay);
        days.push(lastDay);
      } else if (maxLabels >= 2) {
        days = [1, lastDay];
      } else {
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

  const todayPosition = getPosition(new Date());
  const defaultColorHex = '#5258FF';

  // --- Layout constants ---

  const bandBaseTop = 12;
  const bandVerticalSpacing = 48;
  const taskRowHeight = 48;
  const addButtonHeight = 28;
  const addButtonTop = bandBaseTop + flattenedTasks.length * bandVerticalSpacing + 8;
  const completedLaneCollapsedHeight = 28;
  const completedLaneBarHeight = 20;
  const completedLaneRowGap = 6;
  const completedLanePadding = 8;

  const completedTaskRows = useMemo(() => {
    const sortedTasks = [...completedTasks].sort((a, b) => {
      const aStart = new Date(a.startDate!).getTime();
      const bStart = new Date(b.startDate!).getTime();
      return aStart - bStart;
    });

    const rows: { end: number }[] = [];
    const placements = sortedTasks.map(task => {
      const start = new Date(task.startDate!).getTime();
      const end = new Date(task.completedAt!).getTime();
      let rowIndex = rows.findIndex(row => row.end <= start);
      if (rowIndex === -1) {
        rowIndex = rows.length;
        rows.push({ end });
      } else {
        rows[rowIndex].end = Math.max(rows[rowIndex].end, end);
      }
      return { task, rowIndex };
    });

    return { placements, rowCount: rows.length };
  }, [completedTasks]);

  const completedLaneExpandedHeight = Math.max(
    completedLaneCollapsedHeight,
    completedTaskRows.rowCount > 0
      ? completedTaskRows.rowCount * completedLaneBarHeight +
          (completedTaskRows.rowCount - 1) * completedLaneRowGap +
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

  // --- Scroll to today ---

  useEffect(() => {
    if (scrollToToday && dateHeaderRef.current && todayPosition > 0) {
      const scrollLeft = Math.max(0, todayPosition - dateHeaderRef.current.clientWidth / 2);
      dateHeaderRef.current.scrollLeft = scrollLeft;
      if (timelineContentRef.current) {
        timelineContentRef.current.scrollLeft = scrollLeft;
      }
    }
  }, [todayPosition, scrollToToday]);

  useEffect(() => {
    if (scrollToToday) {
      const timer = setTimeout(() => setScrollToToday(false), 100);
      return () => clearTimeout(timer);
    }
  }, [scrollToToday]);

  const scrollToNow = useCallback(() => {
    const containerWidth = dateHeaderRef.current?.clientWidth || 0;
    const scrollLeft = Math.max(0, todayPosition - containerWidth / 2);
    dateHeaderRef.current?.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    timelineContentRef.current?.scrollTo({ left: scrollLeft, behavior: 'smooth' });
  }, [todayPosition]);

  // --- Zoom with cursor anchoring ---

  const handleWheel = useCallback((e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();

      const content = timelineContentRef.current;
      if (content) {
        const rect = content.getBoundingClientRect();
        zoomAnchorRef.current = {
          scrollLeft: content.scrollLeft,
          mouseX: e.clientX - rect.left,
          prevScale: zoomLevel.scale,
        };
      }

      adjustZoom(e.deltaY);
    }
  }, [adjustZoom, zoomLevel.scale]);

  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    if (!anchor) return;
    zoomAnchorRef.current = null;

    const content = timelineContentRef.current;
    if (!content || anchor.prevScale === zoomLevel.scale) return;

    // Position in old timeline that was under the cursor
    const oldPos = anchor.scrollLeft + anchor.mouseX;
    // All positions scale proportionally with zoom
    const ratio = zoomLevel.scale / anchor.prevScale;
    const newPos = oldPos * ratio;
    const newScrollLeft = Math.max(0, newPos - anchor.mouseX);

    content.scrollLeft = newScrollLeft;
    if (dateHeaderRef.current) dateHeaderRef.current.scrollLeft = newScrollLeft;
  }, [zoomLevel.scale]);

  useEffect(() => {
    const container = timelineContainerRef.current;
    if (container) {
      container.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        container.removeEventListener('wheel', handleWheel);
      };
    }
  }, [handleWheel]);

  // --- Memoized color lookup (avoids re-parsing hex per task per render) ---

  const colorMap = useMemo(() => {
    const cache = new Map<string, ReturnType<typeof getThemeColorFromHex>>();
    return (hex: string) => {
      let colors = cache.get(hex);
      if (!colors) {
        colors = getThemeColorFromHex(hex);
        cache.set(hex, colors);
      }
      return colors;
    };
  }, []);

  const leftPanelWidth = 200;

  // --- Hover cursor handlers (ref-based, zero re-renders) ---

  const updateHoverCursor = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (dragging) {
      if (hoverLineRef.current) hoverLineRef.current.style.display = 'none';
      if (hoverHeaderLineRef.current) hoverHeaderLineRef.current.style.display = 'none';
      if (hoverDateContainerRef.current) hoverDateContainerRef.current.style.display = 'none';
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    hoverXRef.current = x;

    if (hoverLineRef.current) {
      hoverLineRef.current.style.left = `${x}px`;
      hoverLineRef.current.style.display = '';
    }
    if (hoverHeaderLineRef.current) {
      hoverHeaderLineRef.current.style.left = `${x}px`;
      hoverHeaderLineRef.current.style.display = '';
    }
    if (hoverDateContainerRef.current) {
      hoverDateContainerRef.current.style.left = `${x}px`;
      hoverDateContainerRef.current.style.display = '';
    }
    if (hoverDateRef.current) {
      hoverDateRef.current.textContent = getDateFromPosition(x).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }, [dragging, getDateFromPosition]);

  const hideHoverCursor = useCallback(() => {
    if (hoverLineRef.current) hoverLineRef.current.style.display = 'none';
    if (hoverHeaderLineRef.current) hoverHeaderLineRef.current.style.display = 'none';
    if (hoverDateContainerRef.current) hoverDateContainerRef.current.style.display = 'none';
  }, []);

  return (
    <div ref={timelineContainerRef} className="flex flex-col h-full">
      {/* Date header row */}
      <div className="border-b border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] flex">
        <div className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)]" style={{ width: `${leftPanelWidth}px` }} />
        <div className="flex-1 overflow-hidden">
          <div
            ref={dateHeaderRef}
            data-date-header
            className="h-20 overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            onScroll={(e) => {
              if (timelineContentRef.current) {
                timelineContentRef.current.scrollLeft = e.currentTarget.scrollLeft;
              }
            }}
          >
            <div className="relative h-full" style={{ width: `${timelineWidth}px` }}>
              {years.map((year) => (
                <div
                  key={year.year}
                  className="absolute top-1 h-5 px-3 flex items-center"
                  style={{ left: `${year.startPos}px`, width: `${Math.max(year.endPos - year.startPos, 120)}px` }}
                >
                  <span className="text-[11px] font-semibold tracking-wide text-[var(--theme-text-low)]">
                    {year.year}
                  </span>
                </div>
              ))}
              {months.map((month) => (
                <div
                  key={month.start.toISOString()}
                  className="absolute top-6 bottom-0 flex flex-col items-stretch"
                  style={{ left: `${month.startPos}px`, width: `${month.endPos - month.startPos}px` }}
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
              ))}

              {/* Header hover elements (positioned from canvas mousemove) */}
              <div
                ref={hoverHeaderLineRef}
                className="absolute top-0 bottom-0 w-px bg-[var(--theme-text-low)] pointer-events-none z-10"
                style={{ display: 'none', opacity: 0.3 }}
              />
              <div
                ref={hoverDateContainerRef}
                className="absolute bottom-1 z-20 pointer-events-none -translate-x-1/2"
                style={{ display: 'none' }}
              >
                <span
                  ref={hoverDateRef}
                  className="text-[10px] font-semibold text-[var(--theme-text-default)] bg-[var(--theme-elevation-low)] px-1.5 py-0.5 rounded border border-[var(--theme-border-neutral-default)] whitespace-nowrap"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex min-h-0 overflow-hidden flex-1">
        {/* Left panel */}
        <div
          className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] h-full"
          style={{ width: `${leftPanelWidth}px` }}
        >
          <div
            ref={taskListRef}
            className="h-full overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            data-task-list
            onScroll={(e) => {
              if (timelineContentRef.current) {
                timelineContentRef.current.scrollTop = e.currentTarget.scrollTop;
              }
            }}
          >
            <div className="relative py-2" style={{ height: `${contentHeight}px`, minHeight: '100%' }}>
            {flattenedTasks.length === 0 ? (
              <div className="text-sm text-[var(--theme-text-low)] px-3 mt-2">
                No tasks yet.
              </div>
            ) : (
              flattenedTasks.map(({ task, depth, hasChildren }, index) => {
                const themeColors = colorMap(task.color || defaultColorHex);
                const top = bandBaseTop + index * bandVerticalSpacing;
                const indent = depth * 16;
                const isCollapsed = collapsedTasks.has(task.id);
                const hiddenDescendantCount = isCollapsed ? (descendantCountMap.get(task.id) ?? 0) : 0;
                const childCount = task.children.length;
                const completedChildCount = task.children.filter(c => c.completed).length;

                return (
                  <div
                    key={task.id}
                    className="absolute w-full px-2 group/task"
                    style={{ top: `${top}px`, height: `${taskRowHeight - 8}px`, width: `${leftPanelWidth}px` }}
                  >
                    <div
                      className="h-full bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] border border-[var(--theme-border-neutral-default)] rounded-lg px-2 flex items-center gap-2 text-left transition-colors cursor-pointer"
                      style={{ marginLeft: `${indent}px` }}
                      onClick={() => {
                        selectTask(task.id);
                        openEventFullScreen(task.id);
                      }}
                    >
                      <div className="relative w-4 h-4 flex-shrink-0">
                        <div
                          className={`absolute inset-0 rounded transition-opacity ${hasChildren ? 'group-hover/task:opacity-0' : ''}`}
                          style={{ backgroundColor: themeColors.color }}
                        />
                        {hasChildren && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCollapse(task.id);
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
            ref={timelineContentRef}
            className="h-full overflow-auto [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
            data-timeline-content
            onScroll={(e) => {
              if (dateHeaderRef.current) {
                dateHeaderRef.current.scrollLeft = e.currentTarget.scrollLeft;
              }
              if (taskListRef.current) {
                taskListRef.current.scrollTop = e.currentTarget.scrollTop;
              }
            }}
          >
            <div
              className="relative"
              style={{ width: `${timelineWidth}px`, height: `${contentHeight}px` }}
              onMouseMove={updateHoverCursor}
              onMouseLeave={hideHoverCursor}
              onClick={(e) => {
                if (recentDragRef.current) return;
                const target = e.target as HTMLElement;
                if (target.closest('[data-task-id]') || target.closest('button')) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const date = getDateFromPosition(x);
                openAddEventModal(null, false, date.toISOString());
              }}
            >
              {months.map((month) => (
                <div
                  key={`sep-${month.start.toISOString()}`}
                  className="absolute top-0 bottom-0 w-px bg-[var(--theme-border-neutral-low)] opacity-30"
                  style={{ left: `${month.startPos}px` }}
                />
              ))}

              {todayPosition >= 0 && todayPosition <= timelineWidth && (
                <>
                  <div className="absolute -top-1" style={{ left: `${todayPosition - 8}px` }}>
                    <div className="w-4 h-4 bg-emerald-500 rotate-45 rounded-[2px] shadow-sm" />
                  </div>
                  <div className="absolute top-4 bottom-4 w-px bg-emerald-500/40" style={{ left: `${todayPosition}px` }} />
                </>
              )}

              {/* Task bars */}
              {flattenedTasks.map(({ task, depth }, index) => {
                const start = new Date(task.startDate!);
                const end = new Date(task.targetDate!);
                const left = getPosition(start);
                const width = getWidth(start, end);
                const top = bandBaseTop + index * bandVerticalSpacing;
                const bandColors = colorMap(task.color || defaultColorHex);
                const isDraggingThis = dragging?.taskId === task.id;
                const barHeight = depth > 0 ? 32 : 40;
                const topOffset = depth > 0 ? 4 : 0;

                const totalChildren = task.children.length;
                const completedChildren = task.children.filter(c => c.completed).length;
                const progress = totalChildren > 0 ? completedChildren / totalChildren : 0;

                return (
                  <div
                    key={task.id}
                    data-task-id={task.id}
                    title={totalChildren > 0 ? `${task.title} (${completedChildren}/${totalChildren})` : task.title}
                    className={`absolute rounded-lg shadow-sm border border-[var(--theme-border-neutral-low)] flex items-center text-sm font-medium text-[var(--theme-text-default)] overflow-hidden group ${
                      isDraggingThis ? 'cursor-grabbing shadow-lg' : 'cursor-grab hover:shadow-md'
                    } transition-shadow`}
                    style={{
                      left: `${left}px`,
                      top: `${top + topOffset}px`,
                      width: `${Math.max(width, 48)}px`,
                      height: `${barHeight}px`,
                      backgroundColor: bandColors.color20,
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

                    <div
                      className="absolute left-0 top-0 bottom-0 w-2 hover:bg-[var(--theme-background-neutral-pressed)] cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      onMouseDown={(e) => handleMouseDown(e, task.id, 'start', left, width)}
                    >
                      <div className="w-0.5 h-4 bg-[var(--theme-text-low)] rounded-full" />
                    </div>

                    <div
                      className="flex-1 px-3 flex items-center min-w-0 relative z-[1]"
                      onMouseDown={(e) => handleMouseDown(e, task.id, 'move', left, width)}
                    >
                      <span className="truncate">{task.title}</span>
                      {totalChildren > 0 && (
                        <span className="ml-auto pl-2 text-[10px] tabular-nums text-[var(--theme-text-low)] flex-shrink-0">
                          {completedChildren}/{totalChildren}
                        </span>
                      )}
                    </div>

                    <div
                      className="absolute right-0 top-0 bottom-0 w-2 hover:bg-[var(--theme-background-neutral-pressed)] cursor-ew-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                      onMouseDown={(e) => handleMouseDown(e, task.id, 'end', left, width)}
                    >
                      <div className="w-0.5 h-4 bg-[var(--theme-text-low)] rounded-full" />
                    </div>
                  </div>
                );
              })}

              {/* Milestone markers (child tasks with targetDate but no startDate) */}
              {flattenedTasks.flatMap(({ task }, index) => {
                const top = bandBaseTop + index * bandVerticalSpacing;
                const milestoneColors = colorMap(task.color || defaultColorHex);

                return task.children
                  .filter(child => child.targetDate && !child.startDate && !child.completed)
                  .map(child => {
                    const milestoneLeft = getPosition(new Date(child.targetDate!));

                    return (
                      <button
                        key={child.id}
                        type="button"
                        className="absolute z-10 flex items-center justify-center rounded-full border border-[var(--theme-border-neutral-low)] shadow-sm"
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
                          openEventFullScreen(child.id, task.id);
                        }}
                      />
                    );
                  });
              })}

              {/* Hover cursor line (ref-based, no React re-renders) */}
              <div
                ref={hoverLineRef}
                className="absolute top-0 bottom-0 w-px bg-[var(--theme-text-low)] pointer-events-none z-20"
                style={{ display: 'none', opacity: 0.15 }}
              />

              {/* Completed lane */}
              {completedCount > 0 && (
                <div
                  className="absolute left-0 right-0 relative"
                  style={{ top: `${completedLaneTop}px`, height: `${completedLaneHeight}px` }}
                  onClick={() => setIsCompletedLaneExpanded(prev => !prev)}
                >
                  {!isCompletedLaneExpanded && (
                    <>
                      {completedTasks.map(task => {
                        const completedAt = new Date(task.completedAt!);
                        const left = getPosition(completedAt);
                        const completedColors = colorMap(task.color || defaultColorHex);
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
                        const completedAt = new Date(milestone.completedAt!);
                        const left = getPosition(completedAt);
                        const mColors = colorMap(parentTask.color || defaultColorHex);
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
                      {completedTaskRows.placements.map(({ task, rowIndex }) => {
                        const start = new Date(task.startDate!);
                        const end = new Date(task.completedAt!);
                        const left = getPosition(start);
                        const width = getWidth(start, end);
                        const expandedColors = colorMap(task.color || defaultColorHex);
                        const top = completedLanePadding + rowIndex * (completedLaneBarHeight + completedLaneRowGap);
                        return (
                          <button
                            key={`cb-${task.id}`}
                            type="button"
                            className="absolute rounded-md border border-[var(--theme-border-neutral-low)] hover:shadow-sm transition-shadow"
                            style={{
                              left: `${left}px`,
                              top: `${top}px`,
                              width: `${Math.max(width, 24)}px`,
                              height: `${completedLaneBarHeight}px`,
                              backgroundColor: expandedColors.color20,
                            }}
                            title={task.title}
                            onClick={(event) => {
                              event.stopPropagation();
                              selectTask(task.id);
                              openEventFullScreen(task.id);
                            }}
                          />
                        );
                      })}
                      {completedMilestones.map(({ milestone, parentTask }) => {
                        const completedAt = new Date(milestone.completedAt!);
                        const left = getPosition(completedAt);
                        const emColors = colorMap(parentTask.color || defaultColorHex);
                        const top = completedLaneHeight - completedLanePadding - 6;
                        return (
                          <button
                            key={`cmb-${milestone.id}`}
                            type="button"
                            className="absolute rounded-full border border-[var(--theme-border-neutral-low)] shadow-sm"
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
                              openEventFullScreen(milestone.id, parentTask.id);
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

      {/* Bottom controls (memoized — won't re-render on parent state changes) */}
      <TimelineControls
        zoomLabel={zoomLevel.label}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onScrollToNow={scrollToNow}
      />
    </div>
  );
}
