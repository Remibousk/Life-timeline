'use client';

import dynamic from 'next/dynamic';
import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { Sidebar } from '@/components/Sidebar';
import { MainContentArea } from '@/components/MainContentArea';
import { FilterBar } from '@/components/FilterBar';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ViewLoadingSkeleton } from '@/components/LoadingState';

const TimelineView = dynamic(
  () => import('@/components/views/TimelineView').then((m) => m.TimelineView),
  { loading: () => <ViewLoadingSkeleton title="Loading timeline" /> }
);

const ListView = dynamic(
  () => import('@/components/views/ListView').then((m) => m.ListView),
  { loading: () => <ViewLoadingSkeleton title="Loading tasks" /> }
);

const CompletedView = dynamic(
  () => import('@/components/views/CompletedView').then((m) => m.CompletedView),
  { loading: () => <ViewLoadingSkeleton title="Loading completed items" /> }
);

const CalendarView = dynamic(
  () => import('@/components/views/CalendarView').then((m) => m.CalendarView),
  { loading: () => <ViewLoadingSkeleton title="Loading calendar" /> }
);

const EventFullScreen = dynamic(
  () => import('@/components/views/EventFullScreen').then((m) => m.EventFullScreen),
  { ssr: false }
);

export default function Home() {
  const { currentView } = useView();
  const { loading, error } = useTimeline();
  const { isCreatingEvent, viewingEventId, closeEventFullScreen } = useUI();

  const isEventModalOpen = isCreatingEvent || Boolean(viewingEventId);

  return (
    <div className="flex h-screen w-screen flex-row overflow-hidden bg-[var(--theme-elevation-default)] text-[var(--theme-text-default)]">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main content */}
      <MainContentArea className="flex flex-col overflow-hidden">
        <FilterBar />
        <div className="flex-1 min-h-0 overflow-hidden">
          <ErrorBoundary key={currentView} fallbackTitle="Something went wrong in this view">
            {loading ? (
              <ViewLoadingSkeleton title="Loading workspace" />
            ) : error ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-[var(--theme-text-danger)]">Error: {error}</div>
              </div>
            ) : (
              <div className="h-full">
                {currentView === 'timeline' && <TimelineView />}
                {currentView === 'list' && <ListView />}
                {currentView === 'completed' && <CompletedView />}
                {currentView === 'calendar' && <CalendarView />}
              </div>
            )}
          </ErrorBoundary>
        </div>
      </MainContentArea>

      {/* Modals (code-split, only loaded when opened) */}
      {isEventModalOpen && (
        <ErrorBoundary
          key={viewingEventId ?? 'create'}
          overlay
          onDismiss={closeEventFullScreen}
          fallbackTitle="Error in event editor"
        >
          <EventFullScreen />
        </ErrorBoundary>
      )}
    </div>
  );
}
