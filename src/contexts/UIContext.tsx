'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface UIState {
  isAddEventModalOpen: boolean;
  isSidebarOpen: boolean;
  selectedGoalId: string | null;
  selectedMilestoneId: string | null;
  editingEventId: string | null;
  viewingEventId: string | null;
  viewingEventType: 'goal' | 'milestone' | 'task' | null;
  parentEventId: string | null; // For breadcrumb when viewing milestone
  defaultSectionId: string | null; // Pre-selected section when adding task
  defaultDate: string | null; // Pre-selected date when adding from calendar
}

interface UIContextType extends UIState {
  openAddEventModal: (eventIdOrSectionId?: string | null, isSection?: boolean, defaultDate?: string) => void;
  closeAddEventModal: () => void;
  openEventFullScreen: (eventId: string, eventType?: 'goal' | 'milestone' | 'task', parentId?: string) => void;
  closeEventFullScreen: () => void;
  navigateToParentEvent: () => void;
  toggleSidebar: () => void;
  selectGoal: (goalId: string | null) => void;
  selectMilestone: (milestoneId: string | null) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UIState>({
    isAddEventModalOpen: false,
    isSidebarOpen: true,
    selectedGoalId: null,
    selectedMilestoneId: null,
    editingEventId: null,
    viewingEventId: null,
    viewingEventType: null,
    parentEventId: null,
    defaultSectionId: null,
    defaultDate: null,
  });

  const openAddEventModal = (eventIdOrSectionId?: string | null, isSection?: boolean, defaultDate?: string) => {
    if (isSection) {
      // Opening modal for new task in a specific section
      setState(prev => ({
        ...prev,
        isAddEventModalOpen: true,
        editingEventId: null,
        defaultSectionId: eventIdOrSectionId || null,
        defaultDate: defaultDate || null,
      }));
    } else {
      // Opening modal for editing an existing event or creating new without section
      setState(prev => ({
        ...prev,
        isAddEventModalOpen: true,
        editingEventId: eventIdOrSectionId || null,
        defaultSectionId: null,
        defaultDate: defaultDate || null,
      }));
    }
  };

  const closeAddEventModal = () => {
    setState(prev => ({
      ...prev,
      isAddEventModalOpen: false,
      editingEventId: null,
      defaultSectionId: null,
      defaultDate: null,
    }));
  };

  const openEventFullScreen = (eventId: string, eventType: 'goal' | 'milestone' | 'task' = 'goal', parentId?: string) => {
    setState(prev => ({
      ...prev,
      viewingEventId: eventId,
      viewingEventType: eventType,
      selectedGoalId: (eventType === 'goal' || eventType === 'task') ? eventId : prev.selectedGoalId,
      parentEventId: parentId || null,
    }));
  };

  const closeEventFullScreen = () => {
    setState(prev => ({
      ...prev,
      viewingEventId: null,
      viewingEventType: null,
      parentEventId: null,
    }));
  };

  const navigateToParentEvent = () => {
    setState(prev => {
      if (!prev.parentEventId) return prev;
      return {
        ...prev,
        viewingEventId: prev.parentEventId,
        viewingEventType: 'goal',
        selectedGoalId: prev.parentEventId,
        parentEventId: null,
      };
    });
  };

  const toggleSidebar = () => {
    setState(prev => ({
      ...prev,
      isSidebarOpen: !prev.isSidebarOpen,
    }));
  };

  const selectGoal = (goalId: string | null) => {
    setState(prev => ({
      ...prev,
      selectedGoalId: goalId,
    }));
  };

  const selectMilestone = (milestoneId: string | null) => {
    setState(prev => ({
      ...prev,
      selectedMilestoneId: milestoneId,
    }));
  };

  return (
    <UIContext.Provider
      value={{
        ...state,
        openAddEventModal,
        closeAddEventModal,
        openEventFullScreen,
        closeEventFullScreen,
        navigateToParentEvent,
        toggleSidebar,
        selectGoal,
        selectMilestone,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const context = useContext(UIContext);
  if (context === undefined) {
    throw new Error('useUI must be used within a UIProvider');
  }
  return context;
}
