'use client';

import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { TimelineView } from '@/components/views/TimelineView';
import { ListView } from '@/components/views/ListView';
import { CompletedView } from '@/components/views/CompletedView';
import { CalendarView } from '@/components/views/CalendarView';
import { AddEventModal } from '@/components/modals/AddEventModal';
import { EventFullScreen } from '@/components/views/EventFullScreen';
import { Sidebar } from '@/components/Sidebar';
import { MainContentArea } from '@/components/MainContentArea';

export default function Home() {
  const { currentView } = useView();
  const { loading, error } = useTimeline();
  
  return (
    <div className="flex h-screen w-screen flex-row overflow-hidden bg-[var(--theme-elevation-default)] text-[var(--theme-text-default)]">
      {/* Sidebar Navigation */}
      <Sidebar />
      
      {/* Main content */}
      <MainContentArea>
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-[var(--theme-text-low)]">Loading...</div>
          </div>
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
      </MainContentArea>
      
      {/* Modals */}
      <AddEventModal />
      <EventFullScreen />
    </div>
  );
}
