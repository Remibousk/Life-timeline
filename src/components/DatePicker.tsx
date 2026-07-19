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
  isAfter,
  isBefore,
  eachDayOfInterval,
} from "date-fns";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAY_LABELS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

interface DatePickerProps {
  startDate: string; // YYYY-MM-DD or ""
  endDate: string; // YYYY-MM-DD or ""
  hasEndDate: boolean;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  onHasEndDateChange: (has: boolean) => void;
  /** Hide the end-date toggle (for single-date use). Defaults to true. */
  showEndDateToggle?: boolean;
  /** Custom label for the pill when no date is set. */
  pillPlaceholder?: string;
}

export function DatePicker({
  startDate,
  endDate,
  hasEndDate,
  onStartDateChange,
  onEndDateChange,
  onHasEndDateChange,
  showEndDateToggle = true,
  pillPlaceholder = "Date",
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"start" | "end">("start");
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    if (startDate) return startOfMonth(new Date(startDate + "T00:00:00"));
    return startOfMonth(new Date());
  });
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);
  const [startInput, setStartInput] = useState("");
  const [endInput, setEndInput] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);

  // Sync text inputs from props
  useEffect(() => {
    if (startDate) {
      setStartInput(format(new Date(startDate + "T00:00:00"), "MM/dd/yyyy"));
    } else {
      setStartInput("");
    }
  }, [startDate]);

  useEffect(() => {
    if (endDate) {
      setEndInput(format(new Date(endDate + "T00:00:00"), "MM/dd/yyyy"));
    } else {
      setEndInput("");
    }
  }, [endDate]);

  // When opening, sync viewMonth to the active date
  useEffect(() => {
    if (isOpen) {
      const relevantDate =
        activeTab === "start" ? startDate : endDate;
      if (relevantDate) {
        setViewMonth(startOfMonth(new Date(relevantDate + "T00:00:00")));
      }
    }
  }, [isOpen, activeTab, startDate, endDate]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  // Format helper
  const formatDisplay = (dateStr: string) => {
    if (!dateStr) return null;
    const d = new Date(dateStr + "T00:00:00");
    return format(d, "MMM d, yyyy");
  };

  // Build calendar grid days
  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const calendarDays = eachDayOfInterval({
    start: calendarStart,
    end: calendarEnd,
  });

  const selectDate = useCallback(
    (day: Date) => {
      const dateStr = format(day, "yyyy-MM-dd");
      if (activeTab === "start") {
        onStartDateChange(dateStr);
        // If end date exists and is before new start, push it forward
        if (hasEndDate && endDate && isBefore(new Date(endDate + "T00:00:00"), day)) {
          onEndDateChange(dateStr);
        }
      } else {
        // If before start date, swap
        if (startDate && isBefore(day, new Date(startDate + "T00:00:00"))) {
          onEndDateChange(startDate);
          onStartDateChange(dateStr);
        } else {
          onEndDateChange(dateStr);
        }
      }
    },
    [activeTab, hasEndDate, startDate, endDate, onStartDateChange, onEndDateChange],
  );

  // Parse typed input and apply
  const commitInput = useCallback(
    (tab: "start" | "end", value: string) => {
      if (!value.trim()) {
        if (tab === "start") onStartDateChange("");
        else onEndDateChange("");
        return;
      }
      const parsed = parse(value, "MM/dd/yyyy", new Date());
      if (isValid(parsed)) {
        const dateStr = format(parsed, "yyyy-MM-dd");
        if (tab === "start") {
          onStartDateChange(dateStr);
          setViewMonth(startOfMonth(parsed));
          if (hasEndDate && endDate && isBefore(new Date(endDate + "T00:00:00"), parsed)) {
            onEndDateChange(dateStr);
          }
        } else {
          if (startDate && isBefore(parsed, new Date(startDate + "T00:00:00"))) {
            onEndDateChange(startDate);
            onStartDateChange(dateStr);
          } else {
            onEndDateChange(dateStr);
          }
          setViewMonth(startOfMonth(parsed));
        }
      }
    },
    [hasEndDate, startDate, endDate, onStartDateChange, onEndDateChange],
  );

  // Keyboard navigation in the calendar grid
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

  // Focus the grid cell when focusedDate changes
  useEffect(() => {
    if (!focusedDate || !gridRef.current) return;
    const key = format(focusedDate, "yyyy-MM-dd");
    const el = gridRef.current.querySelector(
      `[data-date="${key}"]`,
    ) as HTMLElement;
    el?.focus();
  }, [focusedDate]);

  const isInRange = (day: Date) => {
    if (!hasEndDate || !startDate || !endDate) return false;
    const s = new Date(startDate + "T00:00:00");
    const e = new Date(endDate + "T00:00:00");
    return isAfter(day, s) && isBefore(day, e);
  };

  const isRangeStart = (day: Date) => {
    if (!startDate) return false;
    return isSameDay(day, new Date(startDate + "T00:00:00"));
  };

  const isRangeEnd = (day: Date) => {
    if (!hasEndDate || !endDate) return false;
    return isSameDay(day, new Date(endDate + "T00:00:00"));
  };

  const pillLabel = () => {
    const s = formatDisplay(startDate);
    const e = hasEndDate ? formatDisplay(endDate) : null;
    if (s && e && s !== e) return `${s} → ${e}`;
    if (s) return s;
    return pillPlaceholder;
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* Trigger pill */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          setActiveTab("start");
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
      >
        <Calendar size={16} />
        <span>{pillLabel()}</span>
      </button>

      {/* Popover */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-10 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-xl shadow-lg w-[320px] overflow-hidden">
          {/* Tabs: Start / End */}
          <div className="flex items-center border-b border-[var(--theme-border-neutral-default)]">
            <button
              type="button"
              onClick={() => setActiveTab("start")}
              className={`flex-1 text-center py-2.5 text-sm font-medium transition-colors ${
                activeTab === "start"
                  ? "text-[var(--theme-text-brand)] border-b-2 border-[var(--theme-border-brand)]"
                  : "text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
              }`}
            >
              Start
            </button>
            {hasEndDate && (
              <button
                type="button"
                onClick={() => setActiveTab("end")}
                className={`flex-1 text-center py-2.5 text-sm font-medium transition-colors ${
                  activeTab === "end"
                    ? "text-[var(--theme-text-brand)] border-b-2 border-[var(--theme-border-brand)]"
                    : "text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]"
                }`}
              >
                End
              </button>
            )}
          </div>

          {/* Typed input */}
          <div className="px-3 pt-3">
            <input
              ref={activeTab === "start" ? startInputRef : endInputRef}
              type="text"
              inputMode="numeric"
              placeholder="MM/DD/YYYY"
              value={activeTab === "start" ? startInput : endInput}
              onChange={(e) => {
                const v = e.target.value;
                if (activeTab === "start") setStartInput(v);
                else setEndInput(v);
              }}
              onBlur={() => commitInput(activeTab, activeTab === "start" ? startInput : endInput)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitInput(activeTab, activeTab === "start" ? startInput : endInput);
                  // Move focus to grid
                  gridRef.current?.focus();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  setIsOpen(false);
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] text-sm placeholder:text-[var(--theme-text-disabled)] outline-none focus:border-[var(--theme-border-brand)] transition-colors"
            />
          </div>

          {/* Month navigation */}
          <div className="flex items-center justify-between px-3 pt-3 pb-1">
            <button
              type="button"
              onClick={() => setViewMonth(subMonths(viewMonth, 1))}
              className="p-1 rounded-md hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-icon-default)] transition-colors"
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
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
              <ChevronRight size={18} />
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
            className="grid grid-cols-7 px-3 pb-2"
            role="grid"
            aria-label="Calendar"
            onKeyDown={handleGridKeyDown}
          >
            {calendarDays.map((day) => {
              const inCurrentMonth = isSameMonth(day, viewMonth);
              const selected = isRangeStart(day) || isRangeEnd(day);
              const inRange = isInRange(day);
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
                    inCurrentMonth && !selected && !inRange && "text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]",
                    inRange && "bg-[var(--theme-background-brand-default)] text-[var(--theme-text-brand)]",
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

          {/* End date toggle */}
          {showEndDateToggle && (
          <div className="flex items-center justify-between px-3 py-2.5 border-t border-[var(--theme-border-neutral-default)]">
            <span className="text-sm text-[var(--theme-text-default)]">End date</span>
            <button
              type="button"
              role="switch"
              aria-checked={hasEndDate}
              onClick={() => {
                const next = !hasEndDate;
                onHasEndDateChange(next);
                if (next) {
                  // Default end to start if not set
                  if (!endDate && startDate) onEndDateChange(startDate);
                  setActiveTab("end");
                } else {
                  setActiveTab("start");
                  onEndDateChange("");
                }
              }}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                hasEndDate
                  ? "bg-[var(--theme-button-brand-default)]"
                  : "bg-[var(--theme-background-neutral-pressed)]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  hasEndDate ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
}
