'use client';

import { useSyncExternalStore } from 'react';
import { Plus } from 'lucide-react';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { ProfileMenu } from '@/components/ProfileMenu';
import { Button } from '@/components/Button';
import { useUI } from '@/contexts/UIContext';

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'life-timeline.sidebar-collapsed';
const SIDEBAR_STORAGE_EVENT = 'life-timeline:sidebar-storage-change';

function subscribeToSidebarPreference(onStoreChange: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleChange = () => onStoreChange();

  window.addEventListener('storage', handleChange);
  window.addEventListener(SIDEBAR_STORAGE_EVENT, handleChange);

  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(SIDEBAR_STORAGE_EVENT, handleChange);
  };
}

function getSidebarCollapseSnapshot() {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

// Material Symbols "dock_to_left" icon
function DockToLeftIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      height={size}
      viewBox="0 -960 960 960"
      width={size}
      fill="currentColor"
      className={className}
    >
      <path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm120-80v-560H200v560h120Zm80 0h360v-560H400v560Zm-80 0H200h120Z" />
    </svg>
  );
}

export function Sidebar() {
  const isCollapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarCollapseSnapshot,
    () => false
  );
  const { openAddEventModal } = useUI();

  const toggleSidebar = () => {
    const nextValue = !isCollapsed;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(nextValue));
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(SIDEBAR_STORAGE_EVENT));
  };

  return (
    <aside
      style={{ width: isCollapsed ? '56px' : '240px' }}
      className={`
        flex flex-col h-full
        flex-shrink-0
        transition-[width] duration-300 ease-out
        bg-[var(--theme-elevation-low)]
      `}
    >
      {/* Header with profile and toggle */}
      <div className={`flex items-center py-4 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <div
          hidden={isCollapsed}
          aria-hidden={isCollapsed}
          className={`${isCollapsed ? 'opacity-0 w-0 overflow-hidden' : 'opacity-100 transition-opacity duration-200'}`}
        >
          <ProfileMenu />
        </div>
        <button
          onClick={toggleSidebar}
          className="p-2 rounded-lg hover:bg-[var(--theme-background-neutral-hover)] transition-colors flex-shrink-0"
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isCollapsed}
        >
          <DockToLeftIcon size={20} className="text-[var(--theme-text-default)]" />
        </button>
      </div>

      {/* Add Button */}
      <div
        hidden={isCollapsed}
        aria-hidden={isCollapsed}
        className={`px-4 py-4 ${isCollapsed ? 'opacity-0 h-0 overflow-hidden py-0' : 'opacity-100 transition-opacity duration-200'}`}
      >
        <Button
          onClick={() => openAddEventModal()}
          variant="tertiary"
          size="medium"
          className="w-full justify-center gap-2"
          icon={<Plus size={18} />}
        >
          <span>Add Task</span>
        </Button>
      </div>

      {/* Navigation */}
      <nav
        hidden={isCollapsed}
        aria-hidden={isCollapsed}
        className={`flex-1 px-4 py-2 ${isCollapsed ? 'opacity-0 overflow-hidden' : 'opacity-100 transition-opacity duration-200'}`}
      >
        <ViewSwitcher orientation="vertical" />
      </nav>
    </aside>
  );
}
