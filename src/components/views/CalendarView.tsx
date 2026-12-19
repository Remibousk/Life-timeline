'use client';

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, ChevronRight, RefreshCw, ExternalLink, X, Clock } from 'lucide-react';
import { Button } from '@/components/Button';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
import { useDialogA11y } from '@/hooks/useDialogA11y';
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
import { toDateKey, parseLocalDate, exclusiveToInclusiveEndDate } from '@/lib/dates';
import { matchesTaskFilters } from '@/lib/filters';

const SyncModal = dynamic(
  () => import('@/components/modals/SyncModal').then((m) => m.SyncModal),
  { ssr: false }
);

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

const HOUR_HEIGHT = 60;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_LABELS = HOURS.map((h) => {
  if (h === 0) return '';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
});
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface PositionedTimedItem {
  item: CalendarItem;
  topPx: number;
  heightPx: number;
  colIndex: number;
  colCount: number;
}

function layoutTimedItemsForDay(day: Date, items: CalendarItem[]): PositionedTimedItem[] {
  const dayStart = startOfDay(day).getTime();
  const dayEnd = endOfDay(day).getTime();

  const timed = items
    .filter((item) => !item.allDay)
    .map((item) => {
      const clampedStart = Math.max(item.start.getTime(), dayStart);
      const clampedEnd = Math.min(Math.max(item.end.getTime(), clampedStart + 15 * 60_000), dayEnd);
      const startMinutes = (clampedStart - dayStart) / 60_000;
      const durationMinutes = Math.max(20, (clampedEnd - clampedStart) / 60_000);
      return {
        item,
        startMinutes,
        endMinutes: startMinutes + durationMinutes,
        topPx: (startMinutes / 60) * HOUR_HEIGHT,
        heightPx: Math.max(22, (durationMinutes / 60) * HOUR_HEIGHT),
      };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes || b.endMinutes - a.endMinutes);

  // Cluster overlapping intervals and assign columns
  const placed: PositionedTimedItem[] = [];
  let cluster: typeof timed = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEndTimes: number[] = [];
    const assigned = cluster.map((entry) => {
      let colIndex = colEndTimes.findIndex((endMin) => endMin <= entry.startMinutes);
      if (colIndex === -1) {
        colIndex = colEndTimes.length;
        colEndTimes.push(entry.endMinutes);
      } else {
        colEndTimes[colIndex] = entry.endMinutes;
      }
      return { entry, colIndex };
    });

    const colCount = Math.max(1, colEndTimes.length);
    for (const { entry, colIndex } of assigned) {
      placed.push({
        item: entry.item,
        topPx: entry.topPx,
        heightPx: entry.heightPx,
        colIndex,
        colCount,
      });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const entry of timed) {
    if (cluster.length > 0 && entry.startMinutes >= clusterEnd) {
      flushCluster();
    }
    cluster.push(entry);
    clusterEnd = Math.max(clusterEnd, entry.endMinutes);
  }
  flushCluster();

  return placed;
}

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function CalendarView() {
  const { getRootTasks } = useTimeline();
  const { openAddEventModal, openEventFullScreen, selectTask } = useUI();
  const { filters } = useView();

  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [googleEvents, setGoogleEvents] = useState<CalendarEvent[]>([]);
  const [syncedTaskIds, setSyncedTaskIds] = useState<Set<string>>(() => new Set());
  const [syncedPairs, setSyncedPairs] = useState<{ taskId: string; googleEventId: string }[]>([]);
  const [fetchNonce, setFetchNonce] = useState(0);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  const [selectedGoogleEvent, setSelectedGoogleEvent] = useState<CalendarEvent | null>(null);
  const [overflowDay, setOverflowDay] = useState<{ day: Date; items: CalendarItem[] } | null>(null);
  const overflowDialogRef = useRef<HTMLDivElement>(null);
  const googleEventDialogRef = useRef<HTMLDivElement>(null);

  const closeOverflowDialog = useCallback(() => setOverflowDay(null), []);
  const closeGoogleEventDialog = useCallback(() => setSelectedGoogleEvent(null), []);

  useDialogA11y({
    isOpen: Boolean(overflowDay),
    onClose: closeOverflowDialog,
    containerRef: overflowDialogRef,
  });

  useDialogA11y({
    isOpen: Boolean(selectedGoogleEvent),
    onClose: closeGoogleEventDialog,
    containerRef: googleEventDialogRef,
  });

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
    const normalizedQuery = filters.searchQuery?.trim().toLowerCase();

    const renderedTaskIds = new Set<string>();

    tasks.forEach((task) => {
      if (!task.startDate && !task.targetDate) return;
      if (task.completed) return;
      if (!matchesTaskFilters(task, filters)) return;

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
      if (
        normalizedQuery &&
        !event.summary.toLowerCase().includes(normalizedQuery) &&
        !(event.description || '').toLowerCase().includes(normalizedQuery)
      ) {
        return;
      }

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
  }, [getRootTasks, googleEvents, syncedTaskIds, syncedPairs, filters]);

  const getItemsForDay = useCallback(
    (day: Date): CalendarItem[] => {
      const dayStart = startOfDay(day);
      const dayEnd = endOfDay(day);
      return calendarItems.filter((item) => {
        if (item.allDay) {
          return item.start <= dayEnd && item.end >= dayStart;
        }
        // Timed events ending at exact midnight (00:00) belong strictly to the preceding day
        return (
          item.start <= dayEnd &&
          (item.end > dayStart ||
            (item.end.getTime() === item.start.getTime() && item.start >= dayStart))
        );
      });
    },
    [calendarItems]
  );

  const goToToday = () => setCurrentDate(new Date());

  const goToPrevious = () => {
    if (viewMode === 'month') setCurrentDate((prev) => subMonths(prev, 1));
    else if (viewMode === 'week') setCurrentDate((prev) => subWeeks(prev, 1));
    else setCurrentDate((prev) => subDays(prev, 1));
  };

  const goToNext = () => {
    if (viewMode === 'month') setCurrentDate((prev) => addMonths(prev, 1));
    else if (viewMode === 'week') setCurrentDate((prev) => addWeeks(prev, 1));
    else setCurrentDate((prev) => addDays(prev, 1));
  };

  const handleDayClick = (day: Date) => {
    openAddEventModal(null, false, toDateKey(day) ?? undefined);
  };

  const handleEventClick = (e: React.MouseEvent, item: CalendarItem) => {
    e.stopPropagation();
    if ((item.source === 'local' || item.source === 'synced') && item.originalTask) {
      selectTask(item.originalTask.id);
      openEventFullScreen(item.originalTask.id);
    } else if (item.source === 'google' && item.originalEvent) {
      setSelectedGoogleEvent(item.originalEvent);
    }
  };

  const monthDays = useMemo(
    () => eachDayOfInterval({ start: viewStart, end: viewEnd }),
    [viewStart, viewEnd]
  );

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
          <button
            type="button"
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
            type="button"
            onClick={goToNext}
            className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
            aria-label="Next"
          >
            <ChevronRight size={20} className="text-[var(--theme-icon-default)]" />
          </button>
        </div>

        <Button variant="secondary" size="small" onClick={goToToday}>
          Today
        </Button>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[var(--theme-border-neutral-default)] overflow-hidden">
            {(['month', 'week', 'day'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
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

      {googleError && (
        <div className="px-4 py-2 bg-[var(--theme-background-warning-default)] text-[var(--theme-text-warning)] text-sm">
          {googleError}
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {viewMode === 'month' && (
          <MonthView
            days={monthDays}
            currentDate={currentDate}
            getItemsForDay={getItemsForDay}
            onDayClick={handleDayClick}
            onEventClick={handleEventClick}
            onShowMore={(day, items) => setOverflowDay({ day, items })}
          />
        )}
        {viewMode === 'week' && (
          <WeekView
            days={weekDays}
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

      {isSyncModalOpen && (
        <SyncModal
          isOpen={isSyncModalOpen}
          onClose={(didSync) => {
            setIsSyncModalOpen(false);
            if (didSync) {
              setFetchNonce((n) => n + 1);
            }
          }}
        />
      )}

      {/* Overflow Day Popover */}
      {overflowDay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Events on ${format(overflowDay.day, 'MMMM d, yyyy')}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOverflowDay(null);
          }}
        >
          <div
            ref={overflowDialogRef}
            className="w-full max-w-sm rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--theme-border-neutral-default)]">
              <h3 className="text-sm font-semibold text-[var(--theme-text-default)]">
                {format(overflowDay.day, 'EEEE, MMM d, yyyy')}
              </h3>
              <Button
                kind="icon-button"
                size="small"
                variant="text-subtle"
                onClick={() => setOverflowDay(null)}
                icon={<X size={16} />}
                aria-label="Close"
              />
            </div>
            <div className="p-3 space-y-1.5 max-h-72 overflow-auto">
              {overflowDay.items.map((item) => (
                <EventChip
                  key={item.id}
                  item={item}
                  onClick={(e) => {
                    setOverflowDay(null);
                    handleEventClick(e, item);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Google Event Details Dialog */}
      {selectedGoogleEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedGoogleEvent.summary}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedGoogleEvent(null);
          }}
        >
          <div
            ref={googleEventDialogRef}
            className="w-full max-w-md rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--theme-border-neutral-default)]">
              <h3 className="text-base font-semibold text-[var(--theme-text-default)] truncate pr-2">
                {selectedGoogleEvent.summary}
              </h3>
              <Button
                kind="icon-button"
                size="small"
                variant="text-subtle"
                onClick={() => setSelectedGoogleEvent(null)}
                icon={<X size={16} />}
                aria-label="Close"
              />
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="flex items-center gap-2 text-[var(--theme-text-low)]">
                <Clock size={14} />
                <span>
                  {selectedGoogleEvent.start.dateTime
                    ? `${format(parseISO(selectedGoogleEvent.start.dateTime), 'MMM d, yyyy h:mm a')}${
                        selectedGoogleEvent.end.dateTime
                          ? ` – ${format(parseISO(selectedGoogleEvent.end.dateTime), 'h:mm a')}`
                          : ''
                      }`
                    : selectedGoogleEvent.start.date || 'All day'}
                </span>
              </div>
              {selectedGoogleEvent.description && (
                <p className="text-[var(--theme-text-default)] whitespace-pre-wrap break-words max-h-48 overflow-auto">
                  {selectedGoogleEvent.description}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                {isSafeHttpsUrl(selectedGoogleEvent.htmlLink) && (
                  <a
                    href={selectedGoogleEvent.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--theme-border-neutral-default)] text-xs font-medium text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)] transition-colors"
                  >
                    <ExternalLink size={13} />
                    Open in Google Calendar
                  </a>
                )}
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => setSelectedGoogleEvent(null)}
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MonthView({
  days,
  currentDate,
  getItemsForDay,
  onDayClick,
  onEventClick,
  onShowMore,
}: {
  days: Date[];
  currentDate: Date;
  getItemsForDay: (day: Date) => CalendarItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
  onShowMore: (day: Date, items: CalendarItem[]) => void;
}) {
  const rowCount = Math.ceil(days.length / 7);
  return (
    <div className="h-full flex flex-col">
      <div className="grid grid-cols-7 border-b border-[var(--theme-border-neutral-low)]">
        {WEEKDAY_NAMES.map((day) => (
          <div
            key={day}
            className="h-8 flex items-center justify-center text-xs font-medium uppercase text-[var(--theme-text-low)]"
          >
            {day}
          </div>
        ))}
      </div>
      <div
        className="flex-1 grid grid-cols-7"
        style={{ gridTemplateRows: `repeat(${rowCount}, minmax(100px, 1fr))` }}
      >
        {days.map((day) => (
          <DayCell
            key={day.toISOString()}
            day={day}
            isCurrentMonth={isSameMonth(day, currentDate)}
            items={getItemsForDay(day)}
            onClick={() => onDayClick(day)}
            onEventClick={onEventClick}
            onShowMore={onShowMore}
          />
        ))}
      </div>
    </div>
  );
}

function DayCell({
  day,
  isCurrentMonth,
  items,
  onClick,
  onEventClick,
  onShowMore,
}: {
  day: Date;
  isCurrentMonth: boolean;
  items: CalendarItem[];
  onClick: () => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
  onShowMore: (day: Date, items: CalendarItem[]) => void;
}) {
  const today = isToday(day);
  const maxVisible = 3;
  const visibleItems = items.slice(0, maxVisible);
  const moreCount = items.length - maxVisible;

  return (
    <div
      onClick={onClick}
      className={`min-h-[100px] p-1 border-r border-b border-[var(--theme-border-neutral-low)] ${
        !isCurrentMonth ? 'bg-[var(--theme-background-neutral-default)]' : ''
      } hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer transition-colors`}
    >
      <div className="flex justify-end p-1">
        <span
          className={`w-6 h-6 flex items-center justify-center text-sm rounded-full ${
            today
              ? 'bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)]'
              : isCurrentMonth
                ? 'text-[var(--theme-text-default)]'
                : 'text-[var(--theme-text-disabled)]'
          }`}
        >
          {format(day, 'd')}
        </span>
      </div>
      <div className="space-y-0.5 mt-1">
        {visibleItems.map((item) => (
          <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />
        ))}
        {moreCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShowMore(day, items);
            }}
            className="text-xs text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)] hover:underline px-1"
          >
            +{moreCount} more
          </button>
        )}
      </div>
    </div>
  );
}

function EventChip({
  item,
  onClick,
}: {
  item: CalendarItem;
  onClick: (e: React.MouseEvent) => void;
}) {
  const baseClasses =
    'h-[22px] px-2 rounded text-xs font-medium truncate cursor-pointer flex items-center gap-1';

  if (item.source === 'google') {
    return (
      <div
        onClick={onClick}
        className={`${baseClasses} bg-[var(--theme-background-accent-blue-low)] text-[var(--theme-text-default)]`}
        title={item.title}
      >
        {!item.allDay && (
          <span className="text-[10px] opacity-75 flex-shrink-0">
            {format(item.start, 'h:mm a')}
          </span>
        )}
        <span className="truncate">{item.title}</span>
      </div>
    );
  }

  if (item.source === 'synced') {
    return (
      <div
        onClick={onClick}
        className={`${baseClasses} bg-[var(--theme-background-accent-purple-low)] text-[var(--theme-text-default)]`}
        title={`${item.title} (Synced with Google Calendar)`}
      >
        <span className="truncate">{item.title}</span>
      </div>
    );
  }

  const color = item.color || '#A55FFF';
  return (
    <div
      onClick={onClick}
      className={baseClasses}
      style={{ backgroundColor: `${color}33`, borderLeft: `3px solid ${color}` }}
      title={item.title}
    >
      <span className="truncate text-[var(--theme-text-default)]">{item.title}</span>
    </div>
  );
}

function TimedEventBlock({
  positioned,
  onClick,
}: {
  positioned: PositionedTimedItem;
  onClick: (e: React.MouseEvent) => void;
}) {
  const { item, topPx, heightPx, colIndex, colCount } = positioned;
  const widthPct = 100 / colCount;
  const leftPct = colIndex * widthPct;

  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        top: `${topPx}px`,
        height: `${heightPx}px`,
        left: `calc(${leftPct}% + 2px)`,
        width: `calc(${widthPct}% - 4px)`,
      }}
      className="absolute z-10 rounded-md px-1.5 py-0.5 text-left text-xs overflow-hidden border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-accent-blue-low)] text-[var(--theme-text-default)] hover:brightness-95 transition-all"
      title={`${item.title} (${format(item.start, 'h:mm a')} – ${format(item.end, 'h:mm a')})`}
    >
      <div className="font-medium truncate leading-tight">{item.title}</div>
      {heightPx >= 34 && (
        <div className="text-[10px] opacity-80 truncate">
          {format(item.start, 'h:mm a')} – {format(item.end, 'h:mm a')}
        </div>
      )}
    </button>
  );
}

function WeekView({
  days,
  getItemsForDay,
  onDayClick,
  onEventClick,
}: {
  days: Date[];
  getItemsForDay: (day: Date) => CalendarItem[];
  onDayClick: (day: Date) => void;
  onEventClick: (e: React.MouseEvent, item: CalendarItem) => void;
}) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex border-b border-[var(--theme-border-neutral-low)]">
        <div className="w-16 flex-shrink-0" />
        {days.map((day) => (
          <div
            key={day.toISOString()}
            className="flex-1 py-2 text-center border-l border-[var(--theme-border-neutral-low)]"
          >
            <div className="text-xs font-medium uppercase text-[var(--theme-text-low)]">
              {format(day, 'EEE')}
            </div>
            <div
              className={`text-lg font-semibold mt-1 ${
                isToday(day) ? 'text-[var(--theme-text-brand)]' : 'text-[var(--theme-text-default)]'
              }`}
            >
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>

      <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
        <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">
          All day
        </div>
        {days.map((day) => {
          const allDayItems = getItemsForDay(day).filter((item) => item.allDay);
          return (
            <div
              key={day.toISOString()}
              className="flex-1 p-1 border-l border-[var(--theme-border-neutral-low)] space-y-0.5 min-w-0"
              onClick={() => onDayClick(day)}
            >
              {allDayItems.slice(0, 2).map((item) => (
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

      <div className="flex-1 overflow-auto">
        <div className="flex relative" style={{ height: `${24 * HOUR_HEIGHT}px` }}>
          {/* Hour gutter */}
          <div className="w-16 flex-shrink-0">
            {HOURS.map((hour) => (
              <div
                key={hour}
                style={{ height: `${HOUR_HEIGHT}px` }}
                className="px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2"
              >
                {HOUR_LABELS[hour]}
              </div>
            ))}
          </div>

          {/* Day columns with positioned timed events */}
          {days.map((day) => {
            const timedItems = layoutTimedItemsForDay(day, getItemsForDay(day));
            return (
              <div
                key={day.toISOString()}
                className="flex-1 relative border-l border-[var(--theme-border-neutral-low)]"
              >
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    style={{ height: `${HOUR_HEIGHT}px` }}
                    className="border-b border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer"
                    onClick={() => onDayClick(day)}
                  />
                ))}
                {timedItems.map((pos) => (
                  <TimedEventBlock
                    key={pos.item.id}
                    positioned={pos}
                    onClick={(e) => onEventClick(e, pos.item)}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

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
  const allDayItems = items.filter((item) => item.allDay);
  const timedItems = useMemo(() => layoutTimedItemsForDay(day, items), [day, items]);

  return (
    <div className="h-full flex flex-col">
      {allDayItems.length > 0 && (
        <div className="flex border-b border-[var(--theme-border-neutral-default)] min-h-[40px]">
          <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-[var(--theme-text-low)]">
            All day
          </div>
          <div className="flex-1 p-1 space-y-0.5">
            {allDayItems.map((item) => (
              <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        <div className="flex relative" style={{ height: `${24 * HOUR_HEIGHT}px` }}>
          <div className="w-16 flex-shrink-0">
            {HOURS.map((hour) => (
              <div
                key={hour}
                style={{ height: `${HOUR_HEIGHT}px` }}
                className="px-2 text-right text-xs text-[var(--theme-text-low)] -mt-2"
              >
                {HOUR_LABELS[hour]}
              </div>
            ))}
          </div>
          <div className="flex-1 relative border-l border-[var(--theme-border-neutral-low)]">
            {HOURS.map((hour) => (
              <div
                key={hour}
                style={{ height: `${HOUR_HEIGHT}px` }}
                className="border-b border-[var(--theme-border-neutral-low)] hover:bg-[var(--theme-background-neutral-hover)] cursor-pointer"
                onClick={() => onDayClick(day)}
              />
            ))}
            {timedItems.map((pos) => (
              <TimedEventBlock
                key={pos.item.id}
                positioned={pos}
                onClick={(e) => onEventClick(e, pos.item)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
