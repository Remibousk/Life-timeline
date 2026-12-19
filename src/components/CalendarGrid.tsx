"use client";

import { useEffect, useMemo, useCallback, KeyboardEvent, RefObject } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
  addDays,
  isSameMonth,
  isSameDay,
  isAfter,
  isBefore,
  eachDayOfInterval,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface CalendarGridProps {
  viewMonth: Date;
  onViewMonthChange: (next: Date) => void;
  selectedStart: Date | null;
  selectedEnd?: Date | null;
  showRange?: boolean;
  focusedDate: Date | null;
  onFocusedDateChange: (next: Date | null) => void;
  onSelectDate: (day: Date) => void;
  onEscape: () => void;
  gridRef: RefObject<HTMLDivElement | null>;
  chevronSize?: number;
}

export function CalendarGrid({
  viewMonth,
  onViewMonthChange,
  selectedStart,
  selectedEnd = null,
  showRange = false,
  focusedDate,
  onFocusedDateChange,
  onSelectDate,
  onEscape,
  gridRef,
  chevronSize = 16,
}: CalendarGridProps) {
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
    const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [viewMonth]);

  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    if (!focusedDate || !gridRef.current) return;
    const key = format(focusedDate, "yyyy-MM-dd");
    const el = gridRef.current.querySelector(`[data-date="${key}"]`) as HTMLElement | null;
    el?.focus();
  }, [focusedDate, gridRef]);

  const handleGridKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      const baseDate = focusedDate ?? selectedStart ?? today;
      let next: Date | null = null;

      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          next = addDays(baseDate, -1);
          break;
        case "ArrowRight":
          e.preventDefault();
          next = addDays(baseDate, 1);
          break;
        case "ArrowUp":
          e.preventDefault();
          next = addDays(baseDate, -7);
          break;
        case "ArrowDown":
          e.preventDefault();
          next = addDays(baseDate, 7);
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          onSelectDate(baseDate);
          return;
        case "Escape":
          e.preventDefault();
          e.stopPropagation();
          onEscape();
          return;
        default:
          return;
      }

      if (next) {
        onFocusedDateChange(next);
        if (!isSameMonth(next, viewMonth)) {
          onViewMonthChange(startOfMonth(next));
        }
      }
    },
    [
      focusedDate,
      selectedStart,
      today,
      viewMonth,
      onSelectDate,
      onEscape,
      onFocusedDateChange,
      onViewMonthChange,
    ]
  );

  const tabTargetDay = focusedDate ?? selectedStart ?? calendarDays.find((d) => isSameMonth(d, viewMonth)) ?? calendarDays[0];

  return (
    <>
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={() => onViewMonthChange(subMonths(viewMonth, 1))}
          className="p-1 rounded-md hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-icon-default)] transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft size={chevronSize} />
        </button>
        <span className="text-sm font-semibold text-[var(--theme-text-default)]">
          {format(viewMonth, "MMMM yyyy")}
        </span>
        <button
          type="button"
          onClick={() => onViewMonthChange(addMonths(viewMonth, 1))}
          className="p-1 rounded-md hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-icon-default)] transition-colors"
          aria-label="Next month"
        >
          <ChevronRight size={chevronSize} />
        </button>
      </div>

      <div className="grid grid-cols-7 px-3 pb-1">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="text-center text-xs font-medium text-[var(--theme-text-low)] py-1"
          >
            {label}
          </div>
        ))}
      </div>

      <div
        ref={gridRef}
        className="grid grid-cols-7 px-3 pb-2"
        role="grid"
        aria-label="Calendar"
        onKeyDown={handleGridKeyDown}
      >
        {calendarDays.map((day) => {
          const inCurrentMonth = isSameMonth(day, viewMonth);
          const isStart = selectedStart ? isSameDay(day, selectedStart) : false;
          const isEnd = showRange && selectedEnd ? isSameDay(day, selectedEnd) : false;
          const selected = isStart || isEnd;
          const inRange = Boolean(
            showRange &&
              selectedStart &&
              selectedEnd &&
              isAfter(day, selectedStart) &&
              isBefore(day, selectedEnd)
          );
          const isToday = isSameDay(day, today);
          const isTabbable = tabTargetDay ? isSameDay(day, tabTargetDay) : false;
          const key = format(day, "yyyy-MM-dd");

          return (
            <button
              key={key}
              type="button"
              data-date={key}
              tabIndex={isTabbable ? 0 : -1}
              onClick={() => {
                onSelectDate(day);
                onFocusedDateChange(day);
              }}
              onFocus={() => onFocusedDateChange(day)}
              className={[
                "relative w-full aspect-square flex items-center justify-center text-sm rounded-lg transition-colors outline-none",
                "focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)] focus-visible:ring-inset",
                !inCurrentMonth && "text-[var(--theme-text-disabled)]",
                inCurrentMonth &&
                  !selected &&
                  !inRange &&
                  "text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]",
                inRange &&
                  "bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)]",
                selected &&
                  "bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)] font-semibold",
                isToday && !selected && "font-bold",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-label={format(day, "MMMM d, yyyy")}
              aria-selected={selected}
              role="gridcell"
            >
              {format(day, "d")}
              {isToday && !selected && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--theme-button-brand-default)]" />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
