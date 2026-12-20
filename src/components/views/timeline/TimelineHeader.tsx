'use client';

import { memo, RefObject } from 'react';
import type { MonthTick, YearTick } from './timelineUtils';

interface TimelineHeaderProps {
  leftPanelWidth: number;
  timelineWidth: number;
  years: YearTick[];
  months: MonthTick[];
  dateHeaderRef: RefObject<HTMLDivElement | null>;
  hoverHeaderLineRef: RefObject<HTMLDivElement | null>;
  hoverDateContainerRef: RefObject<HTMLDivElement | null>;
  hoverDateRef: RefObject<HTMLSpanElement | null>;
  onHeaderScroll: (scrollLeft: number) => void;
}

export const TimelineHeader = memo(function TimelineHeader({
  leftPanelWidth,
  timelineWidth,
  years,
  months,
  dateHeaderRef,
  hoverHeaderLineRef,
  hoverDateContainerRef,
  hoverDateRef,
  onHeaderScroll,
}: TimelineHeaderProps) {
  return (
    <div className="flex flex-shrink-0 border-b border-subtle bg-gray-2">
      <div
        className="flex-shrink-0 border-r border-subtle"
        style={{ width: `${leftPanelWidth}px` }}
      />
      <div className="flex-1 overflow-hidden">
        <div
          ref={dateHeaderRef}
          data-date-header
          className="h-20 overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar]:hidden"
          style={{ scrollbarWidth: 'none' }}
          onScroll={(e) => onHeaderScroll(e.currentTarget.scrollLeft)}
        >
          <div className="relative h-full" style={{ width: `${timelineWidth}px` }}>
            {years.map((year) => (
              <div
                key={year.year}
                className="absolute top-1 h-5 px-3 flex items-center"
                style={{
                  left: `${year.startPos}px`,
                  width: `${Math.max(year.endPos - year.startPos, 120)}px`,
                }}
              >
                <span className="text-[11px] font-semibold tracking-wide text-secondary">
                  {year.year}
                </span>
              </div>
            ))}
            {months.map((month) => (
              <div
                key={month.key}
                className="absolute top-6 bottom-0 flex flex-col items-stretch"
                style={{
                  left: `${month.startPos}px`,
                  width: `${month.endPos - month.startPos}px`,
                }}
              >
                <span className="mt-1 w-full text-center text-[11px] font-medium uppercase tracking-wide text-primary">
                  {month.label}
                </span>
                {/* Inset per month so "31" and the next month's "1" never run together. */}
                <div className="mt-2 flex w-full justify-between px-1.5 text-[11px] tabular-nums text-secondary">
                  {month.days.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
              </div>
            ))}

            <div
              ref={hoverHeaderLineRef}
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-[var(--text-secondary)]"
              style={{ display: 'none', opacity: 0.3 }}
            />
            <div
              ref={hoverDateContainerRef}
              className="absolute bottom-1 z-20 pointer-events-none -translate-x-1/2"
              style={{ display: 'none' }}
            >
              <span
                ref={hoverDateRef}
                className="whitespace-nowrap rounded border border-subtle bg-gray-2 px-1.5 py-0.5 text-[10px] font-semibold text-primary"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
