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
    <div className="border-b border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-low)] flex flex-shrink-0">
      <div
        className="flex-shrink-0 border-r border-[var(--theme-border-neutral-default)]"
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
                <span className="text-[11px] font-semibold tracking-wide text-[var(--theme-text-low)]">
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
                <span className="mt-1 text-[11px] font-medium uppercase tracking-wide text-[var(--theme-text-default)] text-center w-full">
                  {month.label}
                </span>
                <div className="mt-2 flex justify-between text-[11px] text-[var(--theme-text-low)] w-full">
                  {month.days.map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
              </div>
            ))}

            <div
              ref={hoverHeaderLineRef}
              className="absolute top-0 bottom-0 w-px bg-[var(--theme-text-low)] pointer-events-none z-10"
              style={{ display: 'none', opacity: 0.3 }}
            />
            <div
              ref={hoverDateContainerRef}
              className="absolute bottom-1 z-20 pointer-events-none -translate-x-1/2"
              style={{ display: 'none' }}
            >
              <span
                ref={hoverDateRef}
                className="text-[10px] font-semibold text-[var(--theme-text-default)] bg-[var(--theme-elevation-low)] px-1.5 py-0.5 rounded border border-[var(--theme-border-neutral-default)] whitespace-nowrap"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
