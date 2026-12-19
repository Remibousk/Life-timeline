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
import type { CalendarEvent } from '@/types/calendar';
import { Task } from '@/types/goals';
import {
  toDateKey,
  parseLocalDate,
  exclusiveToInclusiveEndDate,
} from '@/lib/dates';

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
  const { getRootTasks } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectTask } = useUI();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [googleEvents, setGoogleEvents] = useState<CalendarEvent[]>([]);
  const [syncedTaskIds, setSyncedTaskIds] = useState<Set<string>>(() => new Set());
  const [syncedPairs, setSyncedPairs] = useState<{ taskId: string; googleEventId: string }[]>([]);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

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

  useEffect(() => {
    const controller = new AbortController();

    const fetchGoogleEvents = async () => {
      setIsLoadingEvents(true);
      setGoogleError(null);

      try {
        const response = await fetch(
          `/api/calendar/events?timeMin=${encodeURIComponent(viewStart.toISOString())}&timeMax=${encodeURIComponent(viewEnd.toISOString())}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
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
        setSyncedTaskIds(new Set(data.syncedTaskIds || []));
        setSyncedPairs(Array.isArray(data.syncedPairs) ? data.syncedPairs : []);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.error('Failed to fetch Google Calendar events:', error);
        setGoogleError('Failed to load Google Calendar events');
        setGoogleEvents([]);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingEvents(false);
        }
      }
    };

    fetchGoogleEvents();
    return () => controller.abort();
  }, [viewStart, viewEnd, fetchNonce]);

  const calendarItems = useMemo((): CalendarItem[] => {
    const tasks = getRootTasks();
    const items: CalendarItem[] = [];

    const renderedTaskIds = new Set<string>();

    tasks.forEach((task) => {
      if (!task.startDate && !task.targetDate) return;
      if (task.completed) return;

      const start = parseLocalDate(task.startDate ?? task.targetDate);
      const end = parseLocalDate(task.targetDate ?? task.startDate);
      if (!start || !end) return;

      renderedTaskIds.add(task.id);
      const isSynced = syncedTaskIds.has(task.id);

      items.push({
        id: `task-${task.id}`,
        title: task.title,
        start: startOfDay(start),
        end: endOfDay(end < start ? start : end),
        allDay: true,
        color: task.color,
        source: isSynced ? 'synced' : 'local',
        originalTask: task,
      });
    });

    // Only suppress Google events whose mapped task is actually rendered on this calendar
    const hiddenGoogleEventIds = new Set(
      syncedPairs
        .filter((pair) => renderedTaskIds.has(pair.taskId))
        .map((pair) => pair.googleEventId)
    );

    googleEvents.forEach((event) => {
      if (hiddenGoogleEventIds.has(event.id)) return;

      const isAllDay = Boolean(event.start.date && !event.start.dateTime);
      let start: Date;
      let end: Date;

      if (isAllDay && event.start.date) {
        const startKey = toDateKey(event.start.date)!;
        const rawEndKey = toDateKey(event.end.date) ?? startKey;
        const inclusiveEndKey = exclusiveToInclusiveEndDate(startKey, rawEndKey);
        start = startOfDay(parseLocalDate(startKey) ?? new Date());
        end = endOfDay(parseLocalDate(inclusiveEndKey) ?? start);
      } else {
        start = event.start.dateTime
          ? parseISO(event.start.dateTime)
          : parseLocalDate(event.start.date) ?? new Date();
        end = event.end.dateTime
          ? parseISO(event.end.dateTime)
          : parseLocalDate(event.end.date) ?? start;
      }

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
  }, [getRootTasks, googleEvents, syncedTaskIds, syncedPairs]);

  const getItemsForDay = useCallback((day: Date): CalendarItem[] => {
    return calendarItems.filter(item => {
      const dayStart = startOfDay(day);
      const dayEnd = endOfDay(day);
      return item.start <= dayEnd && item.end >= dayStart;
    });
  }, [calendarItems]);

  const goToToday = () => setCurrentDate(new Date());
  
  const goToPrevious = () => {
    if (viewMode === 'month') setCurrentDate(prev => subMonths(prev, 1));
    else if (viewMode === 'week') setCurrentDate(prev => subWeeks(prev, 1));
    else setCurrentDate(prev => subDays(prev, 1));
  };
  
  const goToNext = () => {
    if (viewMode === 'month') setCurrentDate(prev => addMonths(prev, 1));
    else if (viewMode === 'week') setCurrentDate(prev => addWeeks(prev, 1));
    else setCurrentDate(prev => addDays(prev, 1));
  };

  const handleDayClick = (day: Date) => {
    openAddEventModal(null, false, toDateKey(day) ?? undefined);
  };

  const handleEventClick = (e: React.MouseEvent, item: CalendarItem) => {
    e.stopPropagation();
    if ((item.source === 'local' || item.source === 'synced') && item.originalTask) {
      selectTask(item.originalTask.id);
      openEventFullScreen(item.originalTask.id);
    }
  };

  const monthDays = useMemo(() => {
    return eachDayOfInterval({ start: viewStart, end: viewEnd });
  }, [viewStart, viewEnd]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    const end = endOfWeek(currentDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [currentDate]);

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
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--theme-border-neutral-default)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <button onClick={goToPrevious} className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors" aria-label="Previous">
            <ChevronLeft size={20} className="text-[var(--theme-icon-default)]" />
          </button>
          <h2 className="text-xl font-semibold text-[var(--theme-text-default)] min-w-[200px]">{headerText}</h2>
          <button onClick={goToNext} className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors" aria-label="Next">
            <ChevronRight size={20} className="text-[var(--theme-icon-default)]" />
          </button>
        </div>

        <Button variant="secondary" size="small" onClick={goToToday}>Today</Button>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[var(--theme-border-neutral-default)] overflow-hidden">
            {(['month', 'week', 'day'] as ViewMode[]).map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-text-default)]'
                    : 'text-[var(--theme-text-low)] hover:bg-[var(--theme-background-neutral-hover)]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <Button variant="secondary" size="small" icon={<RefreshCw size={16} className={isLoadingEvents ? 'animate-spin' : ''} />} onClick={() => setIsSyncModalOpen(true)} disabled={isLoadingEvents}>
            Sync
          </Button>
        </div>
      </div>

      {googleError && (
        <div className="px-4 py-2 bg-[var(--theme-background-warning-default)] text-[var(--theme-text-warning)] text-sm">
          {googleError}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {viewMode === 'month' && <MonthView days={monthDays} currentDate={currentDate} getItemsForDay={getItemsForDay} onDayClick={handleDayClick} onEventClick={handleEventClick} />}
        {viewMode === 'week' && <WeekView days={weekDays} currentDate={currentDate} getItemsForDay={getItemsForDay} onDayClick={handleDayClick} onEventClick={handleEventClick} />}
        {viewMode === 'day' && <DayView day={currentDate} items={getItemsForDay(currentDate)} onDayClick={handleDayClick} onEventClick={handleEventClick} />}
      </div>

      <SyncModal
        isOpen={isSyncModalOpen}
        onClose={(didSync) => {
          setIsSyncModalOpen(false);
          if (didSync) {
            setFetchNonce((n) => n + 1);
          }
        }}
      />
    </div>
  );
}

function MonthView({ days, currentDate, getItemsForDay, onDayClick, onEventClick }: { days: Date[]; currentDate: Date; getItemsForDay: (day: Date) => CalendarItem[]; onDayClick: (day: Date) => void; onEventClick: (e: React.MouseEvent, item: CalendarItem) => void }) {
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return (
    <div className="h-full flex flex-col">
      <div className="grid grid-cols-7 border-b border-[var(--theme-border-neutral-low)]">
        {weekDays.map(day => (
          <div key={day} className="h-8 flex items-center justify-center text-xs font-medium uppercase text-[var(--theme-text-low)]">{day}</div>
        ))}
      </div>
      <div className="flex-1 grid grid-cols-7 grid-rows-6">
        {days.map(day => (
          <DayCell key={day.toISOString()} day={day} isCurrentMonth={isSameMonth(day, currentDate)} items={getItemsForDay(day)} onClick={() => onDayClick(day)} onEventClick={onEventClick} />
        ))}
      </div>
    </div>
  );
}

function DayCell({ day, isCurrentMonth, items, onClick, onEventClick }: { day: Date; isCurrentMonth: boolean; items: CalendarItem[]; onClick: () => void; onEventClick: (e: React.MouseEvent, item: CalendarItem) => void }) {
  const today = isToday(day);
  const maxVisible = 3;
  const visibleItems = items.slice(0, maxVisible);
  const moreCount = items.length - maxVisible;

  return (
    <div onClick={onClick} className={`min-h-[100px] p-1 border-r border-b border-[var(--theme-border-neutral-low)] ${!isCurrentMonth ? 'bg-[var(--theme-background-neutral-default)]' : ''} hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-colors`}>
      <div className="flex justify-end p-1">
        <span className={`w-6 h-6 flex items-center justify-center text-sm rounded-full ${today ? 'bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)]' : isCurrentMonth ? 'text-[var(--theme-text-default)]' : 'text-[var(--theme-text-disabled)]'}`}>
          {format(day, 'd')}
        </span>
      </div>
      <div className="space-y-0.5 mt-1">
        {visibleItems.map(item => <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />)}
        {moreCount > 0 && <button onClick={(e) => e.stopPropagation()} className="text-xs text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] px-1">+{moreCount} more</button>}
      </div>
    </div>
  );
}

function EventChip({ item, onClick }: { item: CalendarItem; onClick: (e: React.MouseEvent) => void }) {
  const baseClasses = "h-[22px] px-2 rounded text-xs font-medium truncate cursor-pointer flex items-center gap-1";
  
  if (item.source === 'google') {
    return <div onClick={onClick} className={`${baseClasses} bg-[var(--theme-background-accent-blue-low)] text-[var(--theme-text-default)]`} title={item.title}><span className="truncate">{item.title}</span></div>;
  }
  
  if (item.source === 'synced') {
    return <div onClick={onClick} className={`${baseClasses} bg-[var(--theme-background-accent-purple-low)] text-[var(--theme-text-default)]`} title={item.title}><span className="truncate">{item.title}</span></div>;
  }

  const color = item.color || '#A55FFF';
  return (
    <div onClick={onClick} className={baseClasses} style={{ backgroundColor: `${color}33`, borderLeft: `3px solid ${color}` }} title={item.title}>
      <span className="truncate text-[var(--theme-text-default)]">{item.title}</span>
    </div>
  );
}

function WeekView({ days, currentDate, getItemsForDay, onDayClick, onEventClick }: { days: Date[]; currentDate: Date; getItemsForDay: (day: Date) => CalendarItem[]; onDayClick: (day: Date) => void; onEventClick: (e: React.MouseEvent, item: CalendarItem) => void }) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  return (
    <div className="h-full flex flex-col">
      <div className="flex border-b border-[var(--theme-border-neutral-low)]">
        <div className="w-16 flex-shrink-0" />
        {days.map(day => (
          <div key={day.toISOString()} className="flex-1 py-2 text-center border-l border-[var(--theme-border-neutral-low)]">
            <div className="text-xs font-medium uppercase text-[var(--theme-text-low)]">{format(day, 'EEE')}</div>
            <div className={`text-lg font-semibold mt-1 ${isToday(day) ? 'text-[var(--theme-text-brand)]' : 'text-[var(--theme-text-default)]'}`}>{format(day, 'd')}</div>
          </div>
        ))}
      </div>
      <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
        <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">All day</div>
        {days.map(day => {
          const allDayItems = getItemsForDay(day).filter(item => item.allDay);
          return (
            <div key={day.toISOString()} className="flex-1 p-1 border-l border-[var(--theme-border-neutral-low)] space-y-0.5" onClick={() => onDayClick(day)}>
              {allDayItems.slice(0, 2).map(item => <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />)}
              {allDayItems.length > 2 && <span className="text-xs text-[var(--theme-text-low)]">+{allDayItems.length - 2} more</span>}
            </div>
          );
        })}
      </div>
      <div className="flex-1 overflow-auto">
        <div className="relative">
          {hours.map(hour => (
            <div key={hour} className="flex h-[60px] border-b border-[var(--theme-border-neutral-low)]">
              <div className="w-16 flex-shrink-0 px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2">{hour === 0 ? '' : format(new Date().setHours(hour, 0), 'h a')}</div>
              {days.map(day => <div key={day.toISOString()} className="flex-1 border-l border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer" onClick={() => onDayClick(day)} />)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DayView({ day, items, onDayClick, onEventClick }: { day: Date; items: CalendarItem[]; onDayClick: (day: Date) => void; onEventClick: (e: React.MouseEvent, item: CalendarItem) => void }) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const allDayItems = items.filter(item => item.allDay);
  return (
    <div className="h-full flex flex-col">
      {allDayItems.length > 0 && (
        <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
          <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">All day</div>
          <div className="flex-1 p-1 space-y-0.5">{allDayItems.map(item => <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />)}</div>
        </div>
      )}
      <div className="flex-1 overflow-auto">
        <div className="relative">
          {hours.map(hour => (
            <div key={hour} className="flex h-[60px] border-b border-[var(--theme-border-neutral-low)]">
              <div className="w-16 flex-shrink-0 px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2">{hour === 0 ? '' : format(new Date().setHours(hour, 0), 'h a')}</div>
              <div className="flex-1 border-l border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer" onClick={() => onDayClick(day)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
