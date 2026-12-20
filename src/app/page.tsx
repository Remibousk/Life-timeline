'use client';

import dynamic from 'next/dynamic';
import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { Alert, AppMain, AppShell } from '@remos/ui';
import { Sidebar, useSidebarCollapsed } from '@/components/Sidebar';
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

  const [sidebarCollapsed, setSidebarCollapsed] = useSidebarCollapsed();

  const isEventModalOpen = isCreatingEvent || Boolean(viewingEventId);

  return (
    <AppShell
      collapsed={sidebarCollapsed}
      onCollapsedChange={setSidebarCollapsed}
      className="h-dvh w-screen overflow-hidden"
    >
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main content */}
      <AppMain>
        <FilterBar />
        <div className="flex-1 min-h-0 overflow-hidden">
          <ErrorBoundary key={currentView} fallbackTitle="Something went wrong in this view">
            {loading ? (
              <ViewLoadingSkeleton title="Loading workspace" />
            ) : error ? (
              <div className="flex h-64 items-center justify-center p-6">
                <Alert variant="danger" className="max-w-md">
                  Error: {error}
                </Alert>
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
      </AppMain>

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
    </AppShell>
  );
}
