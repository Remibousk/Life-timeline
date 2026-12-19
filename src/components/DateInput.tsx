"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { format, parse, isValid, startOfMonth } from "date-fns";
import { Calendar } from "lucide-react";
import { parseLocalDate } from "@/lib/dates";
import { CalendarGrid } from "@/components/CalendarGrid";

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
  const parsedValue = useMemo(() => parseLocalDate(value), [value]);
  const formattedPropValue = parsedValue ? format(parsedValue, "MM/dd/yyyy") : "";

  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    startOfMonth(parsedValue ?? new Date())
  );
  const [focusedDate, setFocusedDate] = useState<Date | null>(null);
  // null means not actively editing — display prop-derived value without useEffect sync
  const [draftText, setDraftText] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const displayText = draftText ?? formattedPropValue;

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

  const handleOpen = () => {
    if (parsedValue) {
      setViewMonth(startOfMonth(parsedValue));
    }
    setIsOpen(true);
  };

  const selectDate = useCallback(
    (day: Date) => {
      onChange(format(day, "yyyy-MM-dd"));
      setDraftText(null);
      setIsOpen(false);
    },
    [onChange]
  );

  const commitInput = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        onChange("");
        setDraftText(null);
        return;
      }
      const parsed = parse(trimmed, "MM/dd/yyyy", new Date());
      if (isValid(parsed) && parsed.getFullYear() >= 1900 && parsed.getFullYear() <= 2200) {
        onChange(format(parsed, "yyyy-MM-dd"));
        setViewMonth(startOfMonth(parsed));
      }
      // Reset draft so invalid strings revert cleanly to the last valid value
      setDraftText(null);
    },
    [onChange]
  );

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          placeholder={placeholder}
          value={displayText}
          onChange={(e) => setDraftText(e.target.value)}
          onFocus={handleOpen}
          onBlur={() => {
            if (draftText !== null) {
              commitInput(draftText);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commitInput(displayText);
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setDraftText(null);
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

      {isOpen && (
        <div className="absolute top-full left-0 mt-1 z-20 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-xl shadow-lg w-[280px] overflow-hidden pb-1">
          <CalendarGrid
            viewMonth={viewMonth}
            onViewMonthChange={setViewMonth}
            selectedStart={parsedValue}
            focusedDate={focusedDate}
            onFocusedDateChange={setFocusedDate}
            onSelectDate={selectDate}
            onEscape={() => {
              setIsOpen(false);
              inputRef.current?.focus();
            }}
            gridRef={gridRef}
          />
        </div>
      )}
    </div>
  );
}
