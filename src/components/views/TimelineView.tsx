'use client';

import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/Button';
import { goalsApi } from '@/lib/api';

export function TimelineView() {
  const { getGoalsWithMilestones, refreshData } = useTimeline();
  const { openAddEventModal, selectGoal } = useUI();
  const { filters, zoomLevel, zoomIn, zoomOut, adjustZoom } = useView();
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  const [scrollToToday, setScrollToToday] = useState(true);
  const [dragging, setDragging] = useState<{ goalId: string; type: 'start' | 'end' | 'move'; initialX: number; initialLeft: number; initialWidth: number } | null>(null);
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  
  const goals = getGoalsWithMilestones();
  
  // Apply filters
  const filteredGoals = goals.filter(goal => {
    if (filters.searchQuery && !goal.title.toLowerCase().includes(filters.searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });
  
  // Calculate timeline bounds
  const { startDate, endDate, totalDays } = useMemo(() => {
    if (filteredGoals.length === 0) {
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
    
    const allDates = filteredGoals.flatMap(g => [
      new Date(g.startDate),
      new Date(g.targetDate),
      ...g.milestones.map(m => new Date(m.dueDate))
    ]);
    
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
  }, [filteredGoals]);
  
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
    const goal = filteredGoals.find(g => g.id === dragging.goalId);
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

    // If it was just a click (not a drag), open the modal
    if (!wasDragged && dragging.type === 'move') {
      const goal = filteredGoals.find(g => g.id === dragging.goalId);
      if (goal) {
        selectGoal(goal.id);
        openAddEventModal(goal.id);
      }
      setDragging(null);
      setDragStartPos(null);
      return;
    }

    // Otherwise, handle the drag
    const goal = filteredGoals.find(g => g.id === dragging.goalId);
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
  }, [dragging, dragStartPos, filteredGoals, getDateFromPosition, refreshData, selectGoal, openAddEventModal]);
  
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

  const contentHeight = Math.max(
    260,
    bandBaseTop + filteredGoals.length * bandVerticalSpacing + 40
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
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: goal buttons - vertically aligned with timeline rows */}
        <div 
          className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] overflow-y-auto overflow-x-hidden [&::-webkit-scrollbar]:hidden"
          style={{ width: `${leftPanelWidth}px`, scrollbarWidth: 'none' }}
          data-goal-list
          onScroll={(e) => {
            // Sync vertical scroll with timeline content
            const timelineContent = document.querySelector('[data-timeline-content]') as HTMLElement;
            if (timelineContent) {
              timelineContent.scrollTop = e.currentTarget.scrollTop;
            }
          }}
        >
          <div className="relative py-2" style={{ height: `${contentHeight}px` }}>
            {filteredGoals.length === 0 ? (
              <div className="text-sm text-[var(--theme-text-low)] px-3 mt-2">
                No goals yet.
              </div>
            ) : (
              filteredGoals.map((goal, index) => {
                const color = goal.color || defaultColor;
                const top = bandBaseTop + index * bandVerticalSpacing;

                return (
                  <button
                    key={goal.id}
                    type="button"
                    onClick={() => {
                      selectGoal(goal.id);
                      openAddEventModal(goal.id);
                    }}
                    className="absolute w-full px-2"
                    style={{ top: `${top}px`, height: `${goalRowHeight - 8}px`, width: `${leftPanelWidth}px` }}
                  >
                    <div className="h-full bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] border border-[var(--theme-border-neutral-default)] rounded-lg px-2 flex items-center gap-2 text-left transition-colors">
                      <div
                        className="w-4 h-4 rounded flex-shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <p className="text-xs font-medium text-[var(--theme-text-default)] truncate">
                        {goal.title}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
            
            {/* Add button at bottom */}
            <div 
              className="absolute px-3"
              style={{ top: `${bandBaseTop + filteredGoals.length * bandVerticalSpacing + 8}px` }}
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
          </div>
        </div>

        {/* Right: timeline bands */}
        <div className="flex-1 overflow-hidden">
          <div 
            className="h-full overflow-auto"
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
              {filteredGoals.map((goal, index) => {
                const start = new Date(goal.startDate);
                const end = new Date(goal.targetDate);
                const left = getPosition(start);
                const width = getWidth(start, end);
                const top = bandBaseTop + index * bandVerticalSpacing;

                const color = goal.color || defaultColor;
                
                const isDraggingThis = dragging?.goalId === goal.id;

                return (
                  <div
                    key={goal.id}
                    data-goal-id={goal.id}
                    className={`absolute h-10 rounded-lg shadow-sm border border-[var(--theme-border-neutral-low)] flex items-center text-sm font-medium text-[var(--theme-text-default)] overflow-hidden group ${
                      isDraggingThis ? 'cursor-grabbing shadow-lg' : 'cursor-grab hover:shadow-md'
                    } transition-shadow`}
                    style={{
                      left: `${left}px`,
                      top: `${top}px`,
                      width: `${Math.max(width, 48)}px`,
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
