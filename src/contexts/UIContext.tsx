'use client';

import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from 'react';

interface UIState {
  isSidebarOpen: boolean;
  selectedTaskId: string | null;
  viewingEventId: string | null;
  parentEventId: string | null;
  isCreatingEvent: boolean;
  defaultSectionId: string | null;
  defaultParentId: string | null;
  defaultDate: string | null;
}

interface UIContextType extends UIState {
  openAddEventModal: (
    sectionId?: string | null,
    isSection?: boolean,
    defaultDate?: string,
    parentId?: string | null
  ) => void;
  openEventFullScreen: (eventId: string, parentId?: string) => void;
  closeEventFullScreen: () => void;
  navigateToParentEvent: () => void;
  toggleSidebar: () => void;
  selectTask: (taskId: string | null) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UIState>({
    isSidebarOpen: true,
    selectedTaskId: null,
    viewingEventId: null,
    parentEventId: null,
    isCreatingEvent: false,
    defaultSectionId: null,
    defaultParentId: null,
    defaultDate: null,
  });

  const openAddEventModal = useCallback(
    (
      sectionId?: string | null,
      isSection?: boolean,
      defaultDate?: string,
      parentId?: string | null
    ) => {
      setState((prev) => ({
        ...prev,
        viewingEventId: null,
        parentEventId: null,
        isCreatingEvent: true,
        defaultSectionId: isSection ? sectionId || null : null,
        defaultParentId: parentId || null,
        defaultDate: defaultDate || null,
      }));
    },
    []
  );

  const openEventFullScreen = useCallback((eventId: string, parentId?: string) => {
    setState((prev) => ({
      ...prev,
      viewingEventId: eventId,
      selectedTaskId: eventId,
      parentEventId: parentId || null,
      isCreatingEvent: false,
      defaultSectionId: null,
      defaultParentId: null,
      defaultDate: null,
    }));
  }, []);

  const closeEventFullScreen = useCallback(() => {
    setState((prev) => ({
      ...prev,
      viewingEventId: null,
      parentEventId: null,
      isCreatingEvent: false,
      defaultSectionId: null,
      defaultParentId: null,
      defaultDate: null,
    }));
  }, []);

  const navigateToParentEvent = useCallback(() => {
    setState((prev) => {
      if (!prev.parentEventId) return prev;
      return {
        ...prev,
        viewingEventId: prev.parentEventId,
        selectedTaskId: prev.parentEventId,
        parentEventId: null,
      };
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isSidebarOpen: !prev.isSidebarOpen,
    }));
  }, []);

  const selectTask = useCallback((taskId: string | null) => {
    setState((prev) => ({
      ...prev,
      selectedTaskId: taskId,
    }));
  }, []);

  const value = useMemo<UIContextType>(
    () => ({
      ...state,
      openAddEventModal,
      openEventFullScreen,
      closeEventFullScreen,
      navigateToParentEvent,
      toggleSidebar,
      selectTask,
    }),
    [
      state,
      openAddEventModal,
      openEventFullScreen,
      closeEventFullScreen,
      navigateToParentEvent,
      toggleSidebar,
      selectTask,
    ]
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI() {
  const context = useContext(UIContext);
  if (context === undefined) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
}
