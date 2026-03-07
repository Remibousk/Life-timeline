'use client';

import dynamic from 'next/dynamic';
import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { useUI } from '@/contexts/UIContext';
import { Sidebar } from '@/components/Sidebar';
import { MainContentArea } from '@/components/MainContentArea';
import { ViewLoadingSkeleton } from '@/components/LoadingState';

const TimelineView = dynamic(
  () => import('@/components/views/TimelineView').then((module) => module.TimelineView),
  {
    loading: () => <ViewLoadingSkeleton title="Loading timeline" rows={5} />,
  }
);

const ListView = dynamic(
  () => import('@/components/views/ListView').then((module) => module.ListView),
  {
    loading: () => <ViewLoadingSkeleton title="Loading task list" rows={7} />,
  }
);

const CompletedView = dynamic(
  () => import('@/components/views/CompletedView').then((module) => module.CompletedView),
  {
    loading: () => <ViewLoadingSkeleton title="Loading completed items" rows={6} />,
  }
);

const CalendarView = dynamic(
  () => import('@/components/views/CalendarView').then((module) => module.CalendarView),
  {
    loading: () => <ViewLoadingSkeleton title="Loading calendar" rows={6} />,
  }
);

const AddEventModal = dynamic(
  () => import('@/components/modals/AddEventModal').then((module) => module.AddEventModal)
);

const EventFullScreen = dynamic(
  () => import('@/components/views/EventFullScreen').then((module) => module.EventFullScreen)
);

function ErrorState({ message, onRetry }: { message: string; onRetry: () => Promise<void> }) {
  return (
    <div className="flex h-full items-center justify-center px-6">
      <div className="max-w-md rounded-2xl border border-[var(--theme-border-danger)] bg-[var(--theme-background-danger-default)] p-6 text-center">
        <h2 className="text-lg font-semibold text-[var(--theme-text-default)]">
          We could not load your timeline
        </h2>
        <p className="mt-2 text-sm text-[var(--theme-text-danger)]">{message}</p>
        <button
          type="button"
          onClick={() => {
            void onRetry();
          }}
          className="mt-4 inline-flex items-center justify-center rounded-lg border border-[var(--theme-border-neutral-default)] bg-[var(--theme-elevation-default)] px-4 py-2 text-sm font-medium text-[var(--theme-text-default)] transition-colors hover:bg-[var(--theme-background-neutral-hover)]"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

export default function Home() {
  const { currentView } = useView();
  const { loading, error, refreshData } = useTimeline();
  const { isAddEventModalOpen, viewingEventId } = useUI();

  const renderActiveView = () => {
    if (currentView === 'timeline') {
      return <TimelineView />;
    }

    if (currentView === 'list') {
      return <ListView />;
    }

    if (currentView === 'completed') {
      return <CompletedView />;
    }

    return <CalendarView />;
  };

  return (
    <div className="flex h-screen w-screen flex-row overflow-hidden bg-[var(--theme-elevation-default)] text-[var(--theme-text-default)]">
      <Sidebar />

      <MainContentArea>
        {loading ? (
          <ViewLoadingSkeleton title="Loading your plan" rows={7} />
        ) : error ? (
          <ErrorState message={error} onRetry={refreshData} />
        ) : (
          <div className="h-full">{renderActiveView()}</div>
        )}
      </MainContentArea>

      {isAddEventModalOpen && <AddEventModal />}
      {viewingEventId && <EventFullScreen />}
    </div>
  );
}
