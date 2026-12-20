'use client';

import { useCallback, useSyncExternalStore, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import {
  AppSidebar,
  AppSidebarContent,
  AppSidebarHeader,
  AppSidebarItem,
  AppSidebarToggle,
  Button,
} from '@remos/ui';
import { ViewSwitcher } from '@/components/ViewSwitcher';
import { ProfileMenu } from '@/components/ProfileMenu';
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

/**
 * Persisted (localStorage, cross-tab) sidebar collapse preference.
 * Feed it to `<AppShell collapsed onCollapsedChange>`.
 */
export function useSidebarCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarCollapseSnapshot,
    () => false
  );

  const setCollapsed = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(SIDEBAR_STORAGE_EVENT));
  }, []);

  return [collapsed, setCollapsed];
}

interface SidebarProps {
  /** Header slot; defaults to the Clerk-backed profile/theme menu. */
  profileMenu?: ReactNode;
}

/**
 * App navigation rail. Must render inside a Remos `<AppShell>`, which owns the
 * collapsed state and the responsive mobile drawer.
 */
export function Sidebar({ profileMenu = <ProfileMenu /> }: SidebarProps) {
  const { openAddEventModal } = useUI();

  // The same children render in the desktop rail and the mobile drawer. Only
  // the desktop rail can be collapsed, so collapsed-only UI keys off the
  // `data-collapsed` attribute Remos sets on the rail rather than shell state.
  return (
    <AppSidebar aria-label="Sidebar" mobileTitle="Navigation">
      <AppSidebarHeader className="justify-between">
        <div className="min-w-0 in-data-collapsed:hidden">{profileMenu}</div>
        <AppSidebarToggle className="hidden md:inline-flex" />
      </AppSidebarHeader>

      <AppSidebarContent aria-label="Views">
        <div className="px-1 pb-2 in-data-collapsed:hidden">
          <Button variant="tertiary" size="sm" className="w-full" onClick={() => openAddEventModal()}>
            <Plus aria-hidden className="size-4" />
            Add Task
          </Button>
        </div>
        <AppSidebarItem
          icon={<Plus />}
          label="Add Task"
          className="hidden in-data-collapsed:flex"
          onClick={() => openAddEventModal()}
        >
          Add Task
        </AppSidebarItem>
        <ViewSwitcher />
      </AppSidebarContent>
    </AppSidebar>
  );
}
