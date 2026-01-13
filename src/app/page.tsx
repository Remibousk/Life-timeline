'use client';

import { useView } from '@/contexts/ViewContext';
import { useTimeline } from '@/contexts/TimelineContext';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { TimelineView } from '@/components/views/TimelineView';
import { ListView } from '@/components/views/ListView';
import { MilestoneModal } from '@/components/modals/MilestoneModal';
import { AddEventModal } from '@/components/modals/AddEventModal';
import { EventFullScreen } from '@/components/views/EventFullScreen';
import { Plus } from 'lucide-react';
import { useUI } from '@/contexts/UIContext';
import { Button } from '@/components/Button';
import { ProfileMenu } from '@/components/ProfileMenu';

export default function Home() {
  const { currentView } = useView();
  const { loading, error } = useTimeline();
  const { openAddEventModal } = useUI();
  
  return (
    <div className="flex h-screen flex-col bg-[var(--theme-elevation-default)] text-[var(--theme-text-default)]">
      {/* Header */}
      <header className="bg-[var(--theme-elevation-low)] border-b border-[var(--theme-border-neutral-default)] shadow-sm">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between gap-6">
            {/* Left: wordmark */}
            <div>
              <h1 className="text-2xl font-bold text-[var(--theme-text-high)] tracking-tight uppercase">
                Life
              </h1>
              <p className="text-sm text-[var(--theme-text-low)] mt-1">
                Plan and track your life goals
              </p>
            </div>

            {/* Center: view switcher */}
            <div className="flex-1 flex justify-center">
              <ViewSwitcher />
            </div>

            {/* Right: actions */}
            <div className="flex items-center gap-3">
              <Button
                onClick={() => openAddEventModal()}
                variant="primary"
                size="medium"
                className="gap-2 px-5 py-2.5"
                icon={<Plus size={18} />}
              >
                <span>Add</span>
              </Button>
              <ProfileMenu />
            </div>
          </div>
        </div>
      </header>
      
      {/* Main content */}
      <main className="flex-1 min-h-0 overflow-hidden">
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
            {currentView === 'calendar' && (
              <div className="p-6 text-center text-[var(--theme-text-low)]">
                Calendar view coming soon...
              </div>
            )}
          </div>
        )}
      </main>
      
      {/* Modals */}
      <MilestoneModal />
      <AddEventModal />
      <EventFullScreen />
    </div>
  );
}
