import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { TimelineHeader } from './TimelineHeader';
import type { MonthTick, YearTick } from './timelineUtils';

const SAMPLE_YEARS: YearTick[] = [
  { year: 2026, startPos: 0, endPos: 600 },
];

const SAMPLE_MONTHS: MonthTick[] = [
  {
    key: '2026-03',
    label: 'Mar',
    startPos: 0,
    endPos: 300,
    days: [1, 8, 15, 22, 31],
  },
  {
    key: '2026-04',
    label: 'Apr',
    startPos: 300,
    endPos: 600,
    days: [1, 8, 15, 22, 30],
  },
];

describe('TimelineHeader', () => {
  it('renders year and month labels with horizontal inset padding to prevent month-boundary overlap', () => {
    const dateHeaderRef = createRef<HTMLDivElement>();
    const hoverHeaderLineRef = createRef<HTMLDivElement>();
    const hoverDateContainerRef = createRef<HTMLDivElement>();
    const hoverDateRef = createRef<HTMLSpanElement>();

    render(
      <TimelineHeader
        leftPanelWidth={200}
        timelineWidth={600}
        years={SAMPLE_YEARS}
        months={SAMPLE_MONTHS}
        dateHeaderRef={dateHeaderRef}
        hoverHeaderLineRef={hoverHeaderLineRef}
        hoverDateContainerRef={hoverDateContainerRef}
        hoverDateRef={hoverDateRef}
        onHeaderScroll={vi.fn()}
      />
    );

    expect(screen.getByText('2026')).toBeInTheDocument();
    expect(screen.getByText('Mar')).toBeInTheDocument();
    expect(screen.getByText('Apr')).toBeInTheDocument();

    // Verify each month's day-number row has horizontal inset (`px-1.5`) so "31" and "1" never run together
    const day31 = screen.getByText('31');
    const marDayRow = day31.parentElement;
    expect(marDayRow).toHaveClass('px-1.5', 'justify-between', 'tabular-nums');

    const day30 = screen.getByText('30');
    const aprDayRow = day30.parentElement;
    expect(aprDayRow).toHaveClass('px-1.5', 'justify-between', 'tabular-nums');
  });

  it('notifies onHeaderScroll when the date header scrolls horizontally', () => {
    const onHeaderScroll = vi.fn();
    const dateHeaderRef = createRef<HTMLDivElement>();

    const { container } = render(
      <TimelineHeader
        leftPanelWidth={200}
        timelineWidth={600}
        years={SAMPLE_YEARS}
        months={SAMPLE_MONTHS}
        dateHeaderRef={dateHeaderRef}
        hoverHeaderLineRef={createRef<HTMLDivElement>()}
        hoverDateContainerRef={createRef<HTMLDivElement>()}
        hoverDateRef={createRef<HTMLSpanElement>()}
        onHeaderScroll={onHeaderScroll}
      />
    );

    const scroller = container.querySelector('[data-date-header]') as HTMLDivElement;
    Object.defineProperty(scroller, 'scrollLeft', { value: 240, configurable: true });
    fireEvent.scroll(scroller);

    expect(onHeaderScroll).toHaveBeenCalledWith(240);
  });
});
