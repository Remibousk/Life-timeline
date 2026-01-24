'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/Button';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { SyncModal } from '@/components/modals/SyncModal';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  addMonths, 
  subMonths, 
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  isSameMonth, 
  eachDayOfInterval,
  isToday,
  parseISO,
  startOfDay,
  endOfDay,
} from 'date-fns';
import { CalendarEvent } from '@/lib/google-calendar';
import { Task } from '@/types/goals';

type ViewMode = 'month' | 'week' | 'day';

interface CalendarItem {
  id: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  color?: string;
  source: 'local' | 'google' | 'synced';
  originalTask?: Task;
  originalEvent?: CalendarEvent;
}

export function CalendarView() {
  const { getTasks, goals } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectGoal } = useUI();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [googleEvents, setGoogleEvents] = useState<CalendarEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  // Get the date range for the current view
  const { viewStart, viewEnd } = useMemo(() => {
    if (viewMode === 'month') {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      return {
        viewStart: startOfWeek(monthStart, { weekStartsOn: 0 }),
        viewEnd: endOfWeek(monthEnd, { weekStartsOn: 0 }),
      };
    } else if (viewMode === 'week') {
      return {
        viewStart: startOfWeek(currentDate, { weekStartsOn: 0 }),
        viewEnd: endOfWeek(currentDate, { weekStartsOn: 0 }),
      };
    } else {
      return {
        viewStart: startOfDay(currentDate),
        viewEnd: endOfDay(currentDate),
      };
    }
  }, [currentDate, viewMode]);

  // Fetch Google Calendar events
  useEffect(() => {
    const fetchGoogleEvents = async () => {
      setIsLoadingEvents(true);
      setGoogleError(null);
      
      try {
        const response = await fetch(
          `/api/calendar/events?timeMin=${viewStart.toISOString()}&timeMax=${viewEnd.toISOString()}`
        );
        
        if (!response.ok) {
          const data = await response.json();
          if (response.status === 403) {
            setGoogleError(data.error || 'Google account not connected');
          } else if (response.status === 401) {
            setGoogleError('Please sign in to view Google Calendar events');
          } else {
            throw new Error(data.error || 'Failed to fetch events');
          }
          setGoogleEvents([]);
          return;
        }
        
        const data = await response.json();
        setGoogleEvents(data.events || []);
      } catch (error) {
        console.error('Failed to fetch Google Calendar events:', error);
        setGoogleError('Failed to load Google Calendar events');
        setGoogleEvents([]);
      } finally {
        setIsLoadingEvents(false);
      }
    };

    fetchGoogleEvents();
  }, [viewStart, viewEnd]);

  // Convert tasks, goals, and Google events to calendar items
  const calendarItems = useMemo((): CalendarItem[] => {
    const tasks = getTasks();
    const items: CalendarItem[] = [];

    // Add local tasks with dates (filter out completed)
    tasks.forEach(task => {
      if (!task.startDate && !task.targetDate) return;
      if (task.completed) return;

      const start = task.startDate ? parseISO(task.startDate) : parseISO(task.targetDate!);
      const end = task.targetDate ? parseISO(task.targetDate) : start;

      items.push({
        id: `task-${task.id}`,
        title: task.title,
        start,
        end,
        allDay: true, // Tasks are typically all-day events
        color: task.color,
        source: 'local',
        originalTask: task,
      });
    });

    // Add legacy goals with dates (filter out completed)
    goals.forEach(goal => {
      if (!goal.startDate && !goal.targetDate) return;
      // Filter out completed goals
      if (goal.status === 'completed') return;

      const start = goal.startDate ? parseISO(goal.startDate) : parseISO(goal.targetDate);
      const end = goal.targetDate ? parseISO(goal.targetDate) : start;

      // Skip if already added as a task (avoid duplicates)
      if (items.some(item => item.id === `task-${goal.id}`)) return;

      items.push({
        id: `goal-${goal.id}`,
        title: goal.title,
        start,
        end,
        allDay: true,
        color: goal.color,
        source: 'local',
        originalTask: {
          id: goal.id,
          title: goal.title,
          description: goal.description,
          startDate: goal.startDate,
          targetDate: goal.targetDate,
          completed: goal.status === 'completed',
          completedAt: goal.actualEndDate || null,
          dependencies: goal.dependencies || [],
          color: goal.color,
          tags: goal.tags,
          notes: goal.notes,
          order: 0,
          createdAt: goal.createdAt,
          updatedAt: goal.updatedAt,
        } as Task,
      });
    });

    // Add Google Calendar events
    googleEvents.forEach(event => {
      const isAllDay = !!event.start.date && !event.start.dateTime;
      const start = event.start.dateTime 
        ? parseISO(event.start.dateTime)
        : event.start.date 
          ? parseISO(event.start.date)
          : new Date();
      const end = event.end.dateTime 
        ? parseISO(event.end.dateTime)
        : event.end.date 
          ? parseISO(event.end.date)
          : start;

      items.push({
        id: `google-${event.id}`,
        title: event.summary,
        start,
        end,
        allDay: isAllDay,
        source: 'google',
        originalEvent: event,
      });
    });

    return items;
  }, [getTasks, goals, googleEvents]);

  // Get items for a specific day
  const getItemsForDay = useCallback((day: Date): CalendarItem[] => {
    return calendarItems.filter(item => {
      const dayStart = startOfDay(day);
      const dayEnd = endOfDay(day);
      
      // Check if the item overlaps with this day
      return item.start <= dayEnd && item.end >= dayStart;
    });
  }, [calendarItems]);

  // Navigation functions
  const goToToday = () => setCurrentDate(new Date());
  
  const goToPrevious = () => {
    if (viewMode === 'month') {
      setCurrentDate(prev => subMonths(prev, 1));
    } else if (viewMode === 'week') {
      setCurrentDate(prev => subWeeks(prev, 1));
    } else {
      setCurrentDate(prev => subDays(prev, 1));
    }
  };
  
  const goToNext = () => {
    if (viewMode === 'month') {
      setCurrentDate(prev => addMonths(prev, 1));
    } else if (viewMode === 'week') {
      setCurrentDate(prev => addWeeks(prev, 1));
    } else {
      setCurrentDate(prev => addDays(prev, 1));
    }
  };

  // Handle clicking on a day cell
  const handleDayClick = (day: Date) => {
    openAddEventModal(null, false, day.toISOString());
  };

  // Handle clicking on an event
  const handleEventClick = (e: React.MouseEvent, item: CalendarItem) => {
    e.stopPropagation();
    if (item.source === 'local' && item.originalTask) {
      const eventId = item.originalTask.id;
      selectGoal(eventId);
      // Check if it's a goal (legacy) or task
      const isGoal = item.id.startsWith('goal-');
      openEventFullScreen(eventId, isGoal ? 'goal' : 'goal');
    }
    // For Google events, we could open a popover or redirect to Google Calendar
  };

  // Generate days for the month view
  const monthDays = useMemo(() => {
    return eachDayOfInterval({ start: viewStart, end: viewEnd });
  }, [viewStart, viewEnd]);

  // Generate days for week view
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    const end = endOfWeek(currentDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

  // Get header text based on view mode
  const headerText = useMemo(() => {
    if (viewMode === 'month') {
      return format(currentDate, 'MMMM yyyy');
    } else if (viewMode === 'week') {
      const start = startOfWeek(currentDate, { weekStartsOn: 0 });
      const end = endOfWeek(currentDate, { weekStartsOn: 0 });
      if (isSameMonth(start, end)) {
        return `${format(start, 'MMM d')} - ${format(end, 'd, yyyy')}`;
      }
      return `${format(start, 'MMM d')} - ${format(end, 'MMM d, yyyy')}`;
    } else {
      return format(currentDate, 'EEEE, MMMM d, yyyy');
    }
  }, [currentDate, viewMode]);

  return (
    <div className="flex flex-col h-full bg-[var(--theme-elevation-default)]">
      {/* Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--theme-border-neutral-default)] flex-shrink-0">
        {/* Left: Navigation */}
        <div className="flex items-center gap-2">
          <button
            onClick={goToPrevious}
            className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
            aria-label="Previous"
          >
            <ChevronLeft size={20} className="text-[var(--theme-icon-default)]" />
          </button>
          <h2 className="text-xl font-semibold text-[var(--theme-text-default)] min-w-[200px]">
            {headerText}
          </h2>
          <button
            onClick={goToNext}
            className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
            aria-label="Next"
          >
            <ChevronRight size={20} className="text-[var(--theme-icon-default)]" />
          </button>
        </div>

        {/* Center: Today button */}
        <Button 
          variant="secondary" 
          size="small" 
          onClick={goToToday}
        >
          Today
        </Button>

        {/* Right: View toggle + Sync */}
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[var(--theme-border-neutral-default)] overflow-hidden">
            {(['month', 'week', 'day'] as ViewMode[]).map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`
                  px-3 py-1.5 text-sm font-medium capitalize transition-colors
                  ${viewMode === mode
                    ? 'bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-text-default)]'
                    : 'text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)]'
                  }
                `}
              >
                {mode}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="small"
            icon={<RefreshCw size={16} className={isLoadingEvents ? 'animate-spin' : ''} />}
            onClick={() => setIsSyncModalOpen(true)}
            disabled={isLoadingEvents}
          >
            Sync
          </Button>
        </div>
      </div>

      {/* Google Calendar connection status */}
      {googleError && (
        <div className="px-4 py-2 bg-[var(--theme-background-warning-default)] text-[var(--theme-text-warning)] text-sm">
          {googleError}
        </div>
      )}

      {/* Calendar Grid */}
      <div className="flex-1 overflow-auto">
        {viewMode === 'month' && (
          <MonthView
            days={monthDays}
            currentDate={currentDate}
            getItemsForDay={getItemsForDay}
            onDayClick={handleDayClick}
            onEventClick={handleEventClick}
          />
        )}
        {viewMode === 'week' && (
          <WeekView
            days={weekDays}
            currentDate={currentDate}
            getItemsForDay={getItemsForDay}
            onDayClick={handleDayClick}
            onEventClick={handleEventClick}
          />
        )}
        {viewMode === 'day' && (
          <DayView
            day={currentDate}
            items={getItemsForDay(currentDate)}
            onDayClick={handleDayClick}
            onEventClick={handleEventClick}
          />
        )}
      </div>

      {/* Sync Modal */}
      <SyncModal 
        isOpen={isSyncModalOpen} 
        onClose={() => {
          setIsSyncModalOpen(false);
          // Refetch events after sync
          setCurrentDate(new Date(currentDate));
        }} 
      />
    </div>
  );
}

// Month View Component
function MonthView({
  days,
  currentDate,
  getItemsForDay,
  onDayClick,
  onEventClick,
}: {
  days: Date[];
  currentDate: Date;
  getItemsForDay: (day: Date) => CalendarItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
}) {
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="h-full flex flex-col">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b border-[var(--theme-border-neutral-low)]">
        {weekDays.map(day => (
          <div
            key={day}
            className="h-8 flex items-center justify-center text-xs font-medium uppercase text-[var(--theme-text-low)]"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="flex-1 grid grid-cols-7 grid-rows-6">
        {days.map(day => (
          <DayCell
            key={day.toISOString()}
            day={day}
            isCurrentMonth={isSameMonth(day, currentDate)}
            items={getItemsForDay(day)}
            onClick={() => onDayClick(day)}
            onEventClick={onEventClick}
          />
        ))}
      </div>
    </div>
  );
}

// Day Cell Component
function DayCell({
  day,
  isCurrentMonth,
  items,
  onClick,
  onEventClick,
}: {
  day: Date;
  isCurrentMonth: boolean;
  items: CalendarItem[];
  onClick: () => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
}) {
  const today = isToday(day);
  const maxVisible = 3;
  const visibleItems = items.slice(0, maxVisible);
  const moreCount = items.length - maxVisible;

  return (
    <div
      onClick={onClick}
      className={`
        min-h-[100px] p-1 border-r border-b border-[var(--theme-border-neutral-low)]
        ${!isCurrentMonth ? 'bg-[var(--theme-background-neutral-default)]' : ''}
        hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-colors
      `}
    >
      {/* Day number */}
      <div className="flex justify-end p-1">
        <span
          className={`
            w-6 h-6 flex items-center justify-center text-sm rounded-full
            ${today
              ? 'bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)]'
              : isCurrentMonth
                ? 'text-[var(--theme-text-default)]'
                : 'text-[var(--theme-text-disabled)]'
            }
          `}
        >
          {format(day, 'd')}
        </span>
      </div>

      {/* Events stack */}
      <div className="space-y-0.5 mt-1">
        {visibleItems.map(item => (
          <EventChip
            key={item.id}
            item={item}
            onClick={(e) => onEventClick(e, item)}
          />
        ))}
        {moreCount > 0 && (
          <button
            onClick={(e) => e.stopPropagation()}
            className="text-xs text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] px-1"
          >
            +{moreCount} more
          </button>
        )}
      </div>
    </div>
  );
}

// Event Chip Component
function EventChip({
  item,
  onClick,
}: {
  item: CalendarItem;
  onClick: (e: React.MouseEvent) => void;
}) {
  const baseClasses = "h-[22px] px-2 rounded text-xs font-medium truncate cursor-pointer flex items-center gap-1";
  
  if (item.source === 'google') {
    return (
      <div
        onClick={onClick}
        className={`${baseClasses} bg-[var(--theme-background-accent-blue-low)] text-[var(--theme-text-default)]`}
        title={item.title}
      >
        <span className="truncate">{item.title}</span>
      </div>
    );
  }
  
  if (item.source === 'synced') {
    return (
      <div
        onClick={onClick}
        className={`${baseClasses} bg-[var(--theme-background-accent-purple-low)] text-[var(--theme-text-default)]`}
        title={item.title}
      >
        <span className="truncate">{item.title}</span>
      </div>
    );
  }

  // Local task with custom color
  const color = item.color || '#A55FFF'; // Default to brand purple
  
  return (
    <div
      onClick={onClick}
      className={`${baseClasses}`}
      style={{
        backgroundColor: `${color}33`, // 20% opacity
        borderLeft: `3px solid ${color}`,
      }}
      title={item.title}
    >
      <span className="truncate text-[var(--theme-text-default)]">{item.title}</span>
    </div>
  );
}

// Week View Component
function WeekView({
  days,
  currentDate,
  getItemsForDay,
  onDayClick,
  onEventClick,
}: {
  days: Date[];
  currentDate: Date;
  getItemsForDay: (day: Date) => CalendarItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
}) {
  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="h-full flex flex-col">
      {/* Header with day names and dates */}
      <div className="flex border-b border-[var(--theme-border-neutral-low)]">
        <div className="w-16 flex-shrink-0" /> {/* Time gutter spacer */}
        {days.map(day => (
          <div
            key={day.toISOString()}
            className="flex-1 py-2 text-center border-l border-[var(--theme-border-neutral-low)]"
          >
            <div className="text-xs font-medium uppercase text-[var(--theme-text-low)]">
              {format(day, 'EEE')}
            </div>
            <div
              className={`
                text-lg font-semibold mt-1
                ${isToday(day) ? 'text-[var(--theme-text-brand)]' : 'text-[var(--theme-text-default)]'}
              `}
            >
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>

      {/* All-day events section */}
      <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
        <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">
          All day
        </div>
        {days.map(day => {
          const allDayItems = getItemsForDay(day).filter(item => item.allDay);
          return (
            <div
              key={day.toISOString()}
              className="flex-1 p-1 border-l border-[var(--theme-border-neutral-low)] space-y-0.5"
              onClick={() => onDayClick(day)}
            >
              {allDayItems.slice(0, 2).map(item => (
                <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />
              ))}
              {allDayItems.length > 2 && (
                <span className="text-xs text-[var(--theme-text-low)]">
                  +{allDayItems.length - 2} more
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Time grid */}
      <div className="flex-1 overflow-auto">
        <div className="relative">
          {hours.map(hour => (
            <div key={hour} className="flex h-[60px] border-b border-[var(--theme-border-neutral-low)]">
              <div className="w-16 flex-shrink-0 px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2">
                {hour === 0 ? '' : format(new Date().setHours(hour, 0), 'h a')}
              </div>
              {days.map(day => (
                <div
                  key={day.toISOString()}
                  className="flex-1 border-l border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer"
                  onClick={() => onDayClick(day)}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Day View Component
function DayView({
  day,
  items,
  onDayClick,
  onEventClick,
}: {
  day: Date;
  items: CalendarItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
}) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const allDayItems = items.filter(item => item.allDay);

  return (
    <div className="h-full flex flex-col">
      {/* All-day events section */}
      {allDayItems.length > 0 && (
        <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
          <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">
            All day
          </div>
          <div className="flex-1 p-1 space-y-0.5">
            {allDayItems.map(item => (
              <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />
            ))}
          </div>
        </div>
      )}

      {/* Time grid */}
      <div className="flex-1 overflow-auto">
        <div className="relative">
          {hours.map(hour => (
            <div key={hour} className="flex h-[60px] border-b border-[var(--theme-border-neutral-low)]">
              <div className="w-16 flex-shrink-0 px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2">
                {hour === 0 ? '' : format(new Date().setHours(hour, 0), 'h a')}
              </div>
              <div
                className="flex-1 border-l border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer"
                onClick={() => onDayClick(day)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
