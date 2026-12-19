'use client';

import { useMemo, useRef, useEffect, useState, useCallback, useLayoutEffect } from 'react';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { getThemeColorFromHex } from '@/components/ColorPicker';
import { toDateKey, formatDisplayDate } from '@/lib/dates';
import { matchesTaskFilters } from '@/lib/filters';
import {
  DragResizeState,
  TaskSpanKind,
  MIN_TIMELINE_BAR_WIDTH,
  buildChildrenMap,
  buildDescendantCountMap,
  flattenTaskGraph,
  computeTimelineRange,
  getEffectiveScale,
  dateKeyToX,
  xToDateKey,
  clampDragGeometry,
  computeVisibleYears,
  computeVisibleMonths,
  packCompletedTaskRows,
} from './timeline/timelineUtils';
import { TimelineHeader } from './timeline/TimelineHeader';
import { TimelineSidebar } from './timeline/TimelineSidebar';
import { TimelineCanvas } from './timeline/TimelineCanvas';
import { TimelineControls } from './timeline/TimelineControls';

const LEFT_PANEL_WIDTH = 200;
const DEFAULT_COLOR_HEX = '#5258FF';
const BAND_BASE_TOP = 12;
const BAND_VERTICAL_SPACING = 48;
const TASK_ROW_HEIGHT = 48;
const ADD_BUTTON_HEIGHT = 28;
const COMPLETED_LANE_COLLAPSED_HEIGHT = 28;
const COMPLETED_LANE_BAR_HEIGHT = 20;
const COMPLETED_LANE_ROW_GAP = 6;
const COMPLETED_LANE_PADDING = 8;

export function TimelineView() {
  const { getTimelineTasks, updateTask } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectTask } = useUI();
  const { filters, zoomLevel, zoomIn, zoomOut, adjustZoom } = useView();

  const dateHeaderRef = useRef<HTMLDivElement>(null);
  const taskListRef = useRef<HTMLDivElement>(null);
  const timelineContentRef = useRef<HTMLDivElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);

  // Guard against scroll-sync ping-pong between header, list, and canvas
  const scrollSourceRef = useRef<'header' | 'list' | 'content' | null>(null);
  const scrollResetRafRef = useRef<number | null>(null);

  const hoverLineRef = useRef<HTMLDivElement>(null);
  const hoverHeaderLineRef = useRef<HTMLDivElement>(null);
  const hoverDateContainerRef = useRef<HTMLDivElement>(null);
  const hoverDateRef = useRef<HTMLSpanElement>(null);
  const recentDragRef = useRef(false);
  const hasScrolledInitiallyRef = useRef(false);

  const zoomAnchorRef = useRef<{
    scrollLeft: number;
    mouseX: number;
    prevScale: number;
  } | null>(null);

  const [dragging, setDragging] = useState<DragResizeState | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const [collapsedTasks, setCollapsedTasks] = useState<Set<string>>(() => new Set());
  const [isCompletedLaneExpanded, setIsCompletedLaneExpanded] = useState(false);

  // Viewport horizontal scroll window for virtualized year/month headers & gridlines
  const [viewportWindow, setViewportWindow] = useState({ startX: 0, width: 1600 });

  // Stable calendar key for today (computed once on mount)
  const [todayKey] = useState<string>(() => toDateKey(new Date())!);

  const timelineTasks = getTimelineTasks();

  const filteredTasks = useMemo(
    () => timelineTasks.filter((task) => !task.completed && matchesTaskFilters(task, filters)),
    [timelineTasks, filters]
  );

  const completedTasks = useMemo(
    () => timelineTasks.filter((task) => task.completed && matchesTaskFilters(task, filters)),
    [timelineTasks, filters]
  );

  const completedMilestones = useMemo(
    () =>
      timelineTasks
        .flatMap((task) =>
          task.children
            .filter((child) => child.targetDate && !child.startDate)
            .map((child) => ({ milestone: child, parentTask: task }))
        )
        .filter(({ milestone }) => milestone.completed && matchesTaskFilters(milestone, filters)),
    [timelineTasks, filters]
  );

  const completedCount = completedTasks.length + completedMilestones.length;

  const childrenMap = useMemo(() => buildChildrenMap(filteredTasks), [filteredTasks]);
  const descendantCountMap = useMemo(
    () => buildDescendantCountMap(filteredTasks, childrenMap),
    [filteredTasks, childrenMap]
  );
  const flattenedTasks = useMemo(
    () => flattenTaskGraph(filteredTasks, childrenMap, collapsedTasks),
    [filteredTasks, childrenMap, collapsedTasks]
  );

  const range = useMemo(
    () => computeTimelineRange(flattenedTasks, completedTasks, completedMilestones, todayKey),
    [flattenedTasks, completedTasks, completedMilestones, todayKey]
  );

  const effectiveScale = useMemo(
    () => getEffectiveScale(range.totalDays, zoomLevel.scale),
    [range.totalDays, zoomLevel.scale]
  );

  const timelineWidth = range.totalDays * effectiveScale;

  const todayPosition = useMemo(
    () => dateKeyToX(todayKey, range.startKey, effectiveScale),
    [todayKey, range.startKey, effectiveScale]
  );

  const years = useMemo(
    () =>
      computeVisibleYears(
        range,
        effectiveScale,
        viewportWindow.startX,
        viewportWindow.startX + viewportWindow.width
      ),
    [range, effectiveScale, viewportWindow.startX, viewportWindow.width]
  );

  const months = useMemo(
    () =>
      computeVisibleMonths(
        range,
        effectiveScale,
        viewportWindow.startX,
        viewportWindow.startX + viewportWindow.width
      ),
    [range, effectiveScale, viewportWindow.startX, viewportWindow.width]
  );

  const completedTaskRows = useMemo(
    () => packCompletedTaskRows(completedTasks),
    [completedTasks]
  );

  const addButtonTop = BAND_BASE_TOP + flattenedTasks.length * BAND_VERTICAL_SPACING + 8;
  const completedLaneExpandedHeight = Math.max(
    COMPLETED_LANE_COLLAPSED_HEIGHT,
    completedTaskRows.rowCount > 0
      ? completedTaskRows.rowCount * COMPLETED_LANE_BAR_HEIGHT +
          (completedTaskRows.rowCount - 1) * COMPLETED_LANE_ROW_GAP +
          COMPLETED_LANE_PADDING * 2
      : COMPLETED_LANE_COLLAPSED_HEIGHT
  );
  const completedLaneHeight = isCompletedLaneExpanded
    ? completedLaneExpandedHeight
    : COMPLETED_LANE_COLLAPSED_HEIGHT;
  const completedLaneSpacing = completedCount > 0 ? 12 : 0;
  const completedLaneTop = addButtonTop + ADD_BUTTON_HEIGHT + completedLaneSpacing;
  const contentHeight = Math.max(
    260,
    completedLaneTop + (completedCount > 0 ? completedLaneHeight : 0) + 40
  );

  // Track viewport width changes via ResizeObserver
  useEffect(() => {
    const content = timelineContentRef.current;
    if (!content || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width || content.clientWidth || 1600;
      setViewportWindow((prev) =>
        Math.abs(prev.width - width) > 20
          ? { startX: content.scrollLeft, width }
          : prev
      );
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  // Scroll to today once on initial mount
  useEffect(() => {
    if (hasScrolledInitiallyRef.current) return;
    const header = dateHeaderRef.current;
    const content = timelineContentRef.current;
    if (!header || !content || todayPosition <= 0) return;

    hasScrolledInitiallyRef.current = true;
    const scrollLeft = Math.max(0, todayPosition - header.clientWidth / 2);
    header.scrollLeft = scrollLeft;
    content.scrollLeft = scrollLeft;
    const frameId = requestAnimationFrame(() => {
      setViewportWindow({ startX: scrollLeft, width: content.clientWidth || 1600 });
    });
    return () => cancelAnimationFrame(frameId);
  }, [todayPosition]);

  // Hide hover cursor while dragging
  useEffect(() => {
    if (dragging) {
      if (hoverLineRef.current) hoverLineRef.current.style.display = 'none';
      if (hoverHeaderLineRef.current) hoverHeaderLineRef.current.style.display = 'none';
      if (hoverDateContainerRef.current) hoverDateContainerRef.current.style.display = 'none';
    }
  }, [dragging]);

  // Memoized color cache
  const getColors = useMemo(() => {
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

  const scheduleScrollSourceClear = useCallback(() => {
    if (scrollResetRafRef.current !== null) {
      cancelAnimationFrame(scrollResetRafRef.current);
    }
    scrollResetRafRef.current = requestAnimationFrame(() => {
      scrollSourceRef.current = null;
      scrollResetRafRef.current = null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (scrollResetRafRef.current !== null) {
        cancelAnimationFrame(scrollResetRafRef.current);
      }
    };
  }, []);

  const updateViewportStart = useCallback((scrollLeft: number) => {
    setViewportWindow((prev) =>
      Math.abs(prev.startX - scrollLeft) > 150
        ? { ...prev, startX: scrollLeft }
        : prev
    );
  }, []);

  const handleHeaderScroll = useCallback(
    (scrollLeft: number) => {
      if (scrollSourceRef.current === 'content') return;
      scrollSourceRef.current = 'header';
      if (timelineContentRef.current) {
        timelineContentRef.current.scrollLeft = scrollLeft;
      }
      updateViewportStart(scrollLeft);
      scheduleScrollSourceClear();
    },
    [scheduleScrollSourceClear, updateViewportStart]
  );

  const handleListScroll = useCallback(
    (scrollTop: number) => {
      if (scrollSourceRef.current === 'content') return;
      scrollSourceRef.current = 'list';
      if (timelineContentRef.current) {
        timelineContentRef.current.scrollTop = scrollTop;
      }
      scheduleScrollSourceClear();
    },
    [scheduleScrollSourceClear]
  );

  const handleContentScroll = useCallback(
    (scrollLeft: number, scrollTop: number) => {
      if (scrollSourceRef.current === 'header' || scrollSourceRef.current === 'list') return;
      scrollSourceRef.current = 'content';
      if (dateHeaderRef.current) {
        dateHeaderRef.current.scrollLeft = scrollLeft;
      }
      if (taskListRef.current) {
        taskListRef.current.scrollTop = scrollTop;
      }
      updateViewportStart(scrollLeft);
      scheduleScrollSourceClear();
    },
    [scheduleScrollSourceClear, updateViewportStart]
  );

  const scrollToNow = useCallback(() => {
    const containerWidth = dateHeaderRef.current?.clientWidth || 0;
    const scrollLeft = Math.max(0, todayPosition - containerWidth / 2);
    dateHeaderRef.current?.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    timelineContentRef.current?.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    setViewportWindow((prev) => ({ ...prev, startX: scrollLeft }));
  }, [todayPosition]);

  // Wheel zoom anchored to cursor position
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const content = timelineContentRef.current;
        if (content) {
          const rect = content.getBoundingClientRect();
          zoomAnchorRef.current = {
            scrollLeft: content.scrollLeft,
            mouseX: e.clientX - rect.left,
            prevScale: effectiveScale,
          };
        }
        adjustZoom(e.deltaY);
      }
    },
    [adjustZoom, effectiveScale]
  );

  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    if (!anchor) return;
    zoomAnchorRef.current = null;

    const content = timelineContentRef.current;
    if (!content || anchor.prevScale === effectiveScale) return;

    const oldPos = anchor.scrollLeft + anchor.mouseX;
    const ratio = effectiveScale / anchor.prevScale;
    const newPos = oldPos * ratio;
    const newScrollLeft = Math.max(0, newPos - anchor.mouseX);

    content.scrollLeft = newScrollLeft;
    if (dateHeaderRef.current) dateHeaderRef.current.scrollLeft = newScrollLeft;
    const frameId = requestAnimationFrame(() => {
      setViewportWindow((prev) => ({ ...prev, startX: newScrollLeft }));
    });
    return () => cancelAnimationFrame(frameId);
  }, [effectiveScale]);

  useEffect(() => {
    const container = timelineContainerRef.current;
    if (!container) return;
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Drag / resize handlers
  const handleBarMouseDown = useCallback(
    (
      e: React.MouseEvent,
      taskId: string,
      type: 'start' | 'end' | 'move',
      left: number,
      width: number,
      spanKind: TaskSpanKind
    ) => {
      e.stopPropagation();
      dragStartPosRef.current = { x: e.clientX, y: e.clientY };
      setDragging({
        taskId,
        type,
        initialX: e.clientX,
        initialLeft: left,
        initialWidth: width,
        spanKind,
      });
    },
    []
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragging) return;
      const deltaX = e.clientX - dragging.initialX;
      const { left, width } = clampDragGeometry(dragging, deltaX, MIN_TIMELINE_BAR_WIDTH);

      const barElement = timelineContentRef.current?.querySelector(
        `[data-task-id="${dragging.taskId}"]`
      ) as HTMLElement | null;
      if (barElement) {
        barElement.style.left = `${left}px`;
        barElement.style.width = `${width}px`;
      }
    },
    [dragging]
  );

  const handleMouseUp = useCallback(
    async (e: MouseEvent) => {
      const startPos = dragStartPosRef.current;
      if (!dragging || !startPos) {
        setDragging(null);
        dragStartPosRef.current = null;
        return;
      }

      recentDragRef.current = true;
      setTimeout(() => {
        recentDragRef.current = false;
      }, 0);

      const deltaX = Math.abs(e.clientX - startPos.x);
      const deltaY = Math.abs(e.clientY - startPos.y);
      const wasDragged = deltaX > 3 || deltaY > 3;

      if (!wasDragged) {
        if (dragging.type === 'move') {
          selectTask(dragging.taskId);
          openEventFullScreen(dragging.taskId);
        }
        setDragging(null);
        dragStartPosRef.current = null;
        return;
      }

      const barElement = timelineContentRef.current?.querySelector(
        `[data-task-id="${dragging.taskId}"]`
      ) as HTMLElement | null;
      if (!barElement) {
        setDragging(null);
        dragStartPosRef.current = null;
        return;
      }

      const newLeft = parseFloat(barElement.style.left);
      const newWidth = parseFloat(barElement.style.width);
      const newStartKey = xToDateKey(newLeft, range.startKey, effectiveScale);
      const newEndKey = xToDateKey(newLeft + newWidth, range.startKey, effectiveScale);

      const updatePayload =
        dragging.spanKind === 'ongoing'
          ? { startDate: newStartKey }
          : dragging.spanKind === 'point-in-time'
            ? { startDate: newStartKey, targetDate: newStartKey }
            : {
                startDate: newStartKey,
                targetDate: newEndKey < newStartKey ? newStartKey : newEndKey,
              };

      try {
        await updateTask(dragging.taskId, updatePayload);
      } catch (error) {
        console.error('Failed to update task dates:', error);
        barElement.style.left = `${dragging.initialLeft}px`;
        barElement.style.width = `${dragging.initialWidth}px`;
      } finally {
        setDragging(null);
        dragStartPosRef.current = null;
      }
    },
    [dragging, effectiveScale, openEventFullScreen, range.startKey, selectTask, updateTask]
  );

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, handleMouseMove, handleMouseUp]);

  const updateHoverCursor = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (dragging) return;

      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;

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
        const hoverKey = xToDateKey(x, range.startKey, effectiveScale);
        hoverDateRef.current.textContent = formatDisplayDate(hoverKey, 'MMM d, yyyy');
      }
    },
    [dragging, effectiveScale, range.startKey]
  );

  const hideHoverCursor = useCallback(() => {
    if (hoverLineRef.current) hoverLineRef.current.style.display = 'none';
    if (hoverHeaderLineRef.current) hoverHeaderLineRef.current.style.display = 'none';
    if (hoverDateContainerRef.current) hoverDateContainerRef.current.style.display = 'none';
  }, []);

  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (recentDragRef.current) return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-task-id]') || target.closest('button')) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const dateKey = xToDateKey(x, range.startKey, effectiveScale);
      openAddEventModal(null, false, dateKey);
    },
    [effectiveScale, openAddEventModal, range.startKey]
  );

  const toggleCollapse = useCallback((taskId: string) => {
    setCollapsedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }, []);

  const handleOpenTask = useCallback(
    (taskId: string, parentId?: string) => {
      if (!parentId) selectTask(taskId);
      openEventFullScreen(taskId, parentId);
    },
    [openEventFullScreen, selectTask]
  );

  const handleToggleCompletedLane = useCallback(() => {
    setIsCompletedLaneExpanded((prev) => !prev);
  }, []);

  const handleAddEvent = useCallback(() => {
    openAddEventModal();
  }, [openAddEventModal]);

  return (
    <div ref={timelineContainerRef} className="flex flex-col h-full">
      <TimelineHeader
        leftPanelWidth={LEFT_PANEL_WIDTH}
        timelineWidth={timelineWidth}
        years={years}
        months={months}
        dateHeaderRef={dateHeaderRef}
        hoverHeaderLineRef={hoverHeaderLineRef}
        hoverDateContainerRef={hoverDateContainerRef}
        hoverDateRef={hoverDateRef}
        onHeaderScroll={handleHeaderScroll}
      />

      <div className="flex min-h-0 overflow-hidden flex-1">
        <TimelineSidebar
          leftPanelWidth={LEFT_PANEL_WIDTH}
          contentHeight={contentHeight}
          bandBaseTop={BAND_BASE_TOP}
          bandVerticalSpacing={BAND_VERTICAL_SPACING}
          taskRowHeight={TASK_ROW_HEIGHT}
          addButtonTop={addButtonTop}
          completedLaneTop={completedLaneTop}
          completedLaneCollapsedHeight={COMPLETED_LANE_COLLAPSED_HEIGHT}
          completedCount={completedCount}
          isCompletedLaneExpanded={isCompletedLaneExpanded}
          flattenedTasks={flattenedTasks}
          collapsedTasks={collapsedTasks}
          descendantCountMap={descendantCountMap}
          defaultColorHex={DEFAULT_COLOR_HEX}
          getColors={getColors}
          taskListRef={taskListRef}
          onListScroll={handleListScroll}
          onSelectTask={handleOpenTask}
          onToggleCollapse={toggleCollapse}
          onAddEvent={handleAddEvent}
          onToggleCompletedLane={handleToggleCompletedLane}
        />

        <TimelineCanvas
          timelineContentRef={timelineContentRef}
          hoverLineRef={hoverLineRef}
          timelineWidth={timelineWidth}
          contentHeight={contentHeight}
          rangeStartKey={range.startKey}
          todayKey={todayKey}
          todayPosition={todayPosition}
          effectiveScale={effectiveScale}
          months={months}
          flattenedTasks={flattenedTasks}
          completedTasks={completedTasks}
          completedMilestones={completedMilestones}
          completedPlacements={completedTaskRows.placements}
          completedCount={completedCount}
          isCompletedLaneExpanded={isCompletedLaneExpanded}
          bandBaseTop={BAND_BASE_TOP}
          bandVerticalSpacing={BAND_VERTICAL_SPACING}
          completedLaneTop={completedLaneTop}
          completedLaneHeight={completedLaneHeight}
          completedLanePadding={COMPLETED_LANE_PADDING}
          completedLaneBarHeight={COMPLETED_LANE_BAR_HEIGHT}
          completedLaneRowGap={COMPLETED_LANE_ROW_GAP}
          defaultColorHex={DEFAULT_COLOR_HEX}
          dragging={dragging}
          getColors={getColors}
          onContentScroll={handleContentScroll}
          onMouseMove={updateHoverCursor}
          onMouseLeave={hideHoverCursor}
          onCanvasClick={handleCanvasClick}
          onBarMouseDown={handleBarMouseDown}
          onOpenTask={handleOpenTask}
          onToggleCompletedLane={handleToggleCompletedLane}
        />
      </div>

      <TimelineControls
        zoomLabel={zoomLevel.label}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onScrollToNow={scrollToNow}
      />
    </div>
  );
}
