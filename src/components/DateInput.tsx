"use client";

import { useState, useRef, useEffect, useCallback, KeyboardEvent } from "react";
import {
  format,
  parse,
  isValid,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
  addDays,
  isSameMonth,
  isSameDay,
  eachDayOfInterval,
} from "date-fns";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface DateInputProps {
  value: string; // YYYY-MM-DD or ""
  onChange: (date: string) => void;
  placeholder?: string;
  className?: string;
}

export function DateInput({
  value,
  onChange,
  placeholder = "MM/DD/YYYY",
  className = "",
}: DateInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    if (value) return startOfMonth(new Date(value + "T00:00:00"));
    return startOfMonth(new Date());
  });
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);
  const [textValue, setTextValue] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync text from prop
  useEffect(() => {
    if (value) {
      setTextValue(format(new Date(value + "T00:00:00"), "MM/dd/yyyy"));
    } else {
      setTextValue("");
    }
  }, [value]);

  // Sync viewMonth when opening
  useEffect(() => {
    if (isOpen && value) {
      setViewMonth(startOfMonth(new Date(value + "T00:00:00")));
    }
  }, [isOpen, value]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  // Calendar grid
  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const selectDate = useCallback(
    (day: Date) => {
      onChange(format(day, "yyyy-MM-dd"));
      setIsOpen(false);
    },
    [onChange],
  );

  const commitInput = useCallback(
    (val: string) => {
      if (!val.trim()) {
        onChange("");
        return;
      }
      const parsed = parse(val, "MM/dd/yyyy", new Date());
      if (isValid(parsed)) {
        onChange(format(parsed, "yyyy-MM-dd"));
        setViewMonth(startOfMonth(parsed));
      }
    },
    [onChange],
  );

  const handleGridKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (!focusedDate) return;
      let next: Date | null = null;

      switch (e.key) {
        case "ArrowLeft":
          e.preventDefault();
          next = addDays(focusedDate, -1);
          break;
        case "ArrowRight":
          e.preventDefault();
          next = addDays(focusedDate, 1);
          break;
        case "ArrowUp":
          e.preventDefault();
          next = addDays(focusedDate, -7);
          break;
        case "ArrowDown":
          e.preventDefault();
          next = addDays(focusedDate, 7);
          break;
        case "Enter":
        case " ":
          e.preventDefault();
          selectDate(focusedDate);
          return;
        case "Escape":
          e.preventDefault();
          setIsOpen(false);
          inputRef.current?.focus();
          return;
        default:
          return;
      }

      if (next) {
        setFocusedDate(next);
        if (!isSameMonth(next, viewMonth)) {
          setViewMonth(startOfMonth(next));
        }
      }
    },
    [focusedDate, viewMonth, selectDate],
  );

  // Focus grid cell when focusedDate changes
  useEffect(() => {
    if (!focusedDate || !gridRef.current) return;
    const key = format(focusedDate, "yyyy-MM-dd");
    const el = gridRef.current.querySelector(`[data-date="${key}"]`) as HTMLElement;
    el?.focus();
  }, [focusedDate]);

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Input field */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={textValue}
          onChange={(e) => setTextValue(e.target.value)}
          onFocus={() => setIsOpen(true)}
          onBlur={() => commitInput(textValue)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitInput(textValue);
            }
            if (e.key === "Escape") {
              e.preventDefault();
              setIsOpen(false);
            }
          }}
          className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-disabled)] outline-none focus:border-[var(--theme-border-brand)] transition-colors"
        />
        <Calendar
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-icon-low)] pointer-events-none"
        />
      </div>

      {/* Calendar popover */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 z-10 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-xl shadow-lg w-[280px] overflow-hidden">
          {/* Month navigation */}
          <div className="flex items-center justify-between px-3 pt-3 pb-1">
            <button
              type="button"
              onClick={() => setViewMonth(subMonths(viewMonth, 1))}
              className="p-1 rounded-md hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-icon-default)] transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-sm font-semibold text-[var(--theme-text-default)]">
              {format(viewMonth, "MMMM yyyy")}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(addMonths(viewMonth, 1))}
              className="p-1 rounded-md hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-icon-default)] transition-colors"
              aria-label="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Weekday headers */}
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

          {/* Calendar grid */}
          <div
            ref={gridRef}
            className="grid grid-cols-7 px-3 pb-3"
            role="grid"
            aria-label="Calendar"
            onKeyDown={handleGridKeyDown}
          >
            {calendarDays.map((day) => {
              const inCurrentMonth = isSameMonth(day, viewMonth);
              const selected = value ? isSameDay(day, new Date(value + "T00:00:00")) : false;
              const isToday = isSameDay(day, new Date());
              const key = format(day, "yyyy-MM-dd");

              return (
                <button
                  key={key}
                  type="button"
                  data-date={key}
                  tabIndex={selected || (focusedDate && isSameDay(day, focusedDate)) ? 0 : -1}
                  onClick={() => {
                    selectDate(day);
                    setFocusedDate(day);
                  }}
                  onFocus={() => setFocusedDate(day)}
                  className={[
                    "relative w-full aspect-square flex items-center justify-center text-sm rounded-lg transition-colors outline-none",
                    "focus-visible:ring-2 focus-visible:ring-[var(--theme-border-brand)] focus-visible:ring-inset",
                    !inCurrentMonth && "text-[var(--theme-text-disabled)]",
                    inCurrentMonth && !selected && "text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]",
                    selected && "bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)] font-semibold",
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
        </div>
      )}
    </div>
  );
}
