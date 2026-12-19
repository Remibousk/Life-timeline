"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { format, parse, isValid, startOfMonth, isBefore } from "date-fns";
import { Calendar } from "lucide-react";
import { parseLocalDate, formatDisplayDate } from "@/lib/dates";
import { CalendarGrid } from "@/components/CalendarGrid";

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
  const parsedStart = useMemo(() => parseLocalDate(startDate), [startDate]);
  const parsedEnd = useMemo(() => parseLocalDate(endDate), [endDate]);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"start" | "end">("start");
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(parsedStart ?? new Date())
  );
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);
  const [startDraft, setStartDraft] = useState<string | null>(null);
  const [endDraft, setEndDraft] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const startDisplay = startDraft ?? (parsedStart ? format(parsedStart, "MM/dd/yyyy") : "");
  const endDisplay = endDraft ?? (parsedEnd ? format(parsedEnd, "MM/dd/yyyy") : "");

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

  const handleToggleOpen = () => {
    if (!isOpen) {
      setActiveTab("start");
      if (parsedStart) {
        setViewMonth(startOfMonth(parsedStart));
      }
    }
    setIsOpen((prev) => !prev);
  };

  const handleSwitchTab = (tab: "start" | "end") => {
    setActiveTab(tab);
    const relevant = tab === "start" ? parsedStart : parsedEnd;
    if (relevant) {
      setViewMonth(startOfMonth(relevant));
    }
  };

  const selectDate = useCallback(
    (day: Date) => {
      const dateStr = format(day, "yyyy-MM-dd");
      if (activeTab === "start") {
        onStartDateChange(dateStr);
        setStartDraft(null);
        if (hasEndDate && endDate) {
          const endLocal = parseLocalDate(endDate);
          if (endLocal && isBefore(endLocal, day)) {
            onEndDateChange(dateStr);
            setEndDraft(null);
          }
        }
      } else {
        const startLocal = parseLocalDate(startDate);
        if (startDate && startLocal && isBefore(day, startLocal)) {
          onEndDateChange(startDate);
          onStartDateChange(dateStr);
        } else {
          onEndDateChange(dateStr);
        }
        setStartDraft(null);
        setEndDraft(null);
      }
    },
    [activeTab, hasEndDate, startDate, endDate, onStartDateChange, onEndDateChange]
  );

  const commitInput = useCallback(
    (tab: "start" | "end", raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        if (tab === "start") {
          onStartDateChange("");
          setStartDraft(null);
        } else {
          onEndDateChange("");
          setEndDraft(null);
        }
        return;
      }

      const parsed = parse(trimmed, "MM/dd/yyyy", new Date());
      if (isValid(parsed) && parsed.getFullYear() >= 1900 && parsed.getFullYear() <= 2200) {
        const dateStr = format(parsed, "yyyy-MM-dd");
        setViewMonth(startOfMonth(parsed));
        if (tab === "start") {
          onStartDateChange(dateStr);
          if (hasEndDate && endDate) {
            const endLocal = parseLocalDate(endDate);
            if (endLocal && isBefore(endLocal, parsed)) {
              onEndDateChange(dateStr);
            }
          }
        } else {
          const startLocal = parseLocalDate(startDate);
          if (startDate && startLocal && isBefore(parsed, startLocal)) {
            onEndDateChange(startDate);
            onStartDateChange(dateStr);
          } else {
            onEndDateChange(dateStr);
          }
        }
      }

      if (tab === "start") setStartDraft(null);
      else setEndDraft(null);
    },
    [hasEndDate, startDate, endDate, onStartDateChange, onEndDateChange]
  );

  const pillLabel = (() => {
    const s = formatDisplayDate(startDate, "MMM d, yyyy");
    const e = hasEndDate ? formatDisplayDate(endDate, "MMM d, yyyy") : "";
    if (s && e && s !== e) return `${s} → ${e}`;
    if (s) return s;
    return pillPlaceholder;
  })();

  const activeInputValue = activeTab === "start" ? startDisplay : endDisplay;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={handleToggleOpen}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-sm text-[var(--theme-text-default)] transition-colors"
      >
        <Calendar size={16} />
        <span>{pillLabel}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-20 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-xl shadow-lg w-[320px] overflow-hidden">
          <div className="flex items-center border-b border-[var(--theme-border-neutral-default)]">
            <button
              type="button"
              onClick={() => handleSwitchTab("start")}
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
                onClick={() => handleSwitchTab("end")}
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

          <div className="px-3 pt-3">
            <input
              type="text"
              inputMode="numeric"
              placeholder="MM/DD/YYYY"
              value={activeInputValue}
              onChange={(e) => {
                const v = e.target.value;
                if (activeTab === "start") setStartDraft(v);
                else setEndDraft(v);
              }}
              onBlur={() => {
                const draft = activeTab === "start" ? startDraft : endDraft;
                if (draft !== null) {
                  commitInput(activeTab, draft);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitInput(activeTab, activeInputValue);
                  const activeCell = gridRef.current?.querySelector(
                    '[tabindex="0"]'
                  ) as HTMLElement | null;
                  activeCell?.focus();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setStartDraft(null);
                  setEndDraft(null);
                  setIsOpen(false);
                }
              }}
              className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-input-default)] text-[var(--theme-text-default)] text-sm placeholder:text-[var(--theme-text-disabled)] outline-none focus:border-[var(--theme-border-brand)] transition-colors"
            />
          </div>

          <CalendarGrid
            viewMonth={viewMonth}
            onViewMonthChange={setViewMonth}
            selectedStart={parsedStart}
            selectedEnd={hasEndDate ? parsedEnd : null}
            showRange={hasEndDate}
            focusedDate={focusedDate}
            onFocusedDateChange={setFocusedDate}
            onSelectDate={selectDate}
            onEscape={() => setIsOpen(false)}
            gridRef={gridRef}
            chevronSize={18}
          />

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
                    if (!endDate && startDate) onEndDateChange(startDate);
                    handleSwitchTab("end");
                  } else {
                    handleSwitchTab("start");
                    onEndDateChange("");
                    setEndDraft(null);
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
