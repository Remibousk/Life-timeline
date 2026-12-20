'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, ChevronRight, RefreshCw, ExternalLink, Clock } from 'lucide-react';
import {
  Alert,
  Button,
  ButtonGroup,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  IconButton,
  type ButtonGroupOption,
} from '@remos/ui';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { useView } from '@/contexts/ViewContext';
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
import { getThemeColorFromHex } from '@/lib/eventColors';

const SyncModal = dynamic(
  () => import('@/components/modals/SyncModal').then((m) => m.SyncModal),
  { ssr: false }
);

type ViewMode = 'month' | 'week' | 'day';

const VIEW_MODE_OPTIONS: ButtonGroupOption<ViewMode>[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
  { value: 'day', label: 'Day' },
];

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
    <div className="flex h-full flex-col">
      <div className="flex h-14 flex-shrink-0 items-center justify-between gap-3 border-b border-subtle px-4">
        <div className="flex items-center gap-2">
          <IconButton variant="ghost" onClick={goToPrevious} aria-label="Previous">
            <ChevronLeft aria-hidden />
          </IconButton>
          <h2 className="min-w-[200px] text-xl font-semibold text-primary">{headerText}</h2>
          <IconButton variant="ghost" onClick={goToNext} aria-label="Next">
            <ChevronRight aria-hidden />
          </IconButton>
        </div>

        <Button variant="secondary" size="sm" onClick={goToToday}>
          Today
        </Button>

        <div className="flex items-center gap-2">
          <ButtonGroup
            size="sm"
            ariaLabel="Calendar view"
            value={viewMode}
            onChange={setViewMode}
            options={VIEW_MODE_OPTIONS}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsSyncModalOpen(true)}
            disabled={isLoadingEvents}
          >
            <RefreshCw aria-hidden className={isLoadingEvents ? 'size-4 animate-spin motion-reduce:animate-none' : 'size-4'} />
            Sync
          </Button>
        </div>
      </div>

      {googleError && (
        <Alert variant="warning" layout="banner">
          {googleError}
        </Alert>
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

      {/* Overflow day list */}
      <Dialog
        open={Boolean(overflowDay)}
        onOpenChange={(open) => {
          if (!open) setOverflowDay(null);
        }}
      >
        {overflowDay && (
          <DialogContent size="sm" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle className="type-sm">
                {format(overflowDay.day, 'EEEE, MMM d, yyyy')}
              </DialogTitle>
            </DialogHeader>
            <DialogBody className="max-h-72 space-y-1.5 pb-4">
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
            </DialogBody>
          </DialogContent>
        )}
      </Dialog>

      {/* Google event details */}
      <Dialog
        open={Boolean(selectedGoogleEvent)}
        onOpenChange={(open) => {
          if (!open) setSelectedGoogleEvent(null);
        }}
      >
        {selectedGoogleEvent && (
          <DialogContent aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle className="truncate">{selectedGoogleEvent.summary}</DialogTitle>
            </DialogHeader>
            <DialogBody className="space-y-3 pb-4 text-sm">
              <div className="flex items-center gap-2 text-secondary">
                <Clock aria-hidden size={14} />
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
                <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-primary">
                  {selectedGoogleEvent.description}
                </p>
              )}
            </DialogBody>
            <DialogFooter>
              {isSafeHttpsUrl(selectedGoogleEvent.htmlLink) && (
                <Button variant="outline" size="sm" asChild>
                  <a href={selectedGoogleEvent.htmlLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink aria-hidden className="size-3.5" />
                    Open in Google Calendar
                  </a>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => setSelectedGoogleEvent(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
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
      <div className="grid grid-cols-7 border-b border-subtle">
        {WEEKDAY_NAMES.map((day) => (
          <div
            key={day}
            className="h-8 flex items-center justify-center text-xs font-medium uppercase text-secondary"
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
      className={`min-h-[100px] p-1 border-r border-b border-subtle ${
        !isCurrentMonth ? 'bg-gray-a2' : ''
      } hover:bg-gray-a3 cursor-pointer transition-colors`}
    >
      <div className="flex justify-end p-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          aria-label={`Add event on ${format(day, 'MMMM d, yyyy')}`}
          className={`w-6 h-6 flex items-center justify-center text-sm rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
            today
              ? 'bg-accent-solid text-accent-foreground'
              : isCurrentMonth
                ? 'text-primary hover:bg-gray-a4'
                : 'text-disabled hover:bg-gray-a4'
          }`}
        >
          {format(day, 'd')}
        </button>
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
            className="rounded px-1 text-xs text-secondary hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
    'h-[22px] w-full px-2 rounded text-left text-xs font-medium truncate cursor-pointer flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

  if (item.source === 'google') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClasses} bg-blue-a3 text-primary`}
        title={item.title}
      >
        {!item.allDay && (
          <span className="text-[10px] opacity-75 flex-shrink-0">
            {format(item.start, 'h:mm a')}
          </span>
        )}
        <span className="truncate">{item.title}</span>
      </button>
    );
  }

  if (item.source === 'synced') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${baseClasses} bg-[var(--category-purple-20)] text-primary`}
        title={`${item.title} (Synced with Google Calendar)`}
      >
        <span className="truncate">{item.title}</span>
      </button>
    );
  }

  const { color, color20 } = getThemeColorFromHex(item.color);
  return (
    <button
      type="button"
      onClick={onClick}
      className={baseClasses}
      style={{ backgroundColor: color20, borderLeft: `3px solid ${color}` }}
      title={item.title}
    >
      <span className="truncate text-primary">{item.title}</span>
    </button>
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
      className="absolute z-10 rounded-md px-1.5 py-0.5 text-left text-xs overflow-hidden border border-default bg-blue-a3 text-primary hover:brightness-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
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
      <div className="flex border-b border-subtle">
        <div className="w-16 flex-shrink-0" />
        {days.map((day) => (
          <div
            key={day.toISOString()}
            className="flex-1 py-2 text-center border-l border-subtle"
          >
            <button
              type="button"
              onClick={() => onDayClick(day)}
              aria-label={`Add event on ${format(day, 'MMMM d, yyyy')}`}
              className="mx-auto flex flex-col items-center rounded px-2 py-0.5 transition-colors hover:bg-gray-a3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span className="text-xs font-medium uppercase text-secondary">
                {format(day, 'EEE')}
              </span>
              <span
                className={`text-lg font-semibold mt-1 ${
                  isToday(day) ? 'text-accent' : 'text-primary'
                }`}
              >
                {format(day, 'd')}
              </span>
            </button>
          </div>
        ))}
      </div>

      <div className="flex border-b border-default min-h-[40px]">
        <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-secondary">
          All day
        </div>
        {days.map((day) => {
          const allDayItems = getItemsForDay(day).filter((item) => item.allDay);
          return (
            <div
              key={day.toISOString()}
              className="flex-1 p-1 border-l border-subtle space-y-0.5 min-w-0"
              onClick={() => onDayClick(day)}
            >
              {allDayItems.slice(0, 2).map((item) => (
                <EventChip key={item.id} item={item} onClick={(e) => onEventClick(e, item)} />
              ))}
              {allDayItems.length > 2 && (
                <span className="text-xs text-secondary">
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
                className="px-2 text-right text-xs text-secondary -mt-2"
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
                className="flex-1 relative border-l border-subtle"
              >
                {HOURS.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    aria-label={`Add event on ${format(day, 'MMMM d, yyyy')} at ${HOUR_LABELS[hour] || '12 AM'}`}
                    style={{ height: `${HOUR_HEIGHT}px` }}
                    className="block w-full border-b border-subtle hover:bg-gray-a3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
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
        <div className="flex border-b border-default min-h-[40px]">
          <div className="w-16 flex-shrink-0 px-2 py-1 text-xs text-secondary">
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
                className="px-2 text-right text-xs text-secondary -mt-2"
              >
                {HOUR_LABELS[hour]}
              </div>
            ))}
          </div>
          <div className="flex-1 relative border-l border-subtle">
            {HOURS.map((hour) => (
              <button
                key={hour}
                type="button"
                aria-label={`Add event on ${format(day, 'MMMM d, yyyy')} at ${HOUR_LABELS[hour] || '12 AM'}`}
                style={{ height: `${HOUR_HEIGHT}px` }}
                className="block w-full border-b border-subtle hover:bg-gray-a3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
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
