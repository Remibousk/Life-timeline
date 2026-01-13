'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface UIState {
  isMilestoneModalOpen: boolean;
  isAddEventModalOpen: boolean;
  isSidebarOpen: boolean;
  selectedGoalId: string | null;
  selectedMilestoneId: string | null;
  editingEventId: string | null;
  editingMilestoneId: string | null;
  viewingEventId: string | null;
}

interface UIContextType extends UIState {
  openMilestoneModal: (milestoneId?: string, goalId?: string) => void;
  closeMilestoneModal: () => void;
  openAddEventModal: (eventId?: string) => void;
  closeAddEventModal: () => void;
  openEventFullScreen: (eventId: string) => void;
  closeEventFullScreen: () => void;
  toggleSidebar: () => void;
  selectGoal: (goalId: string | null) => void;
  selectMilestone: (milestoneId: string | null) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<UIState>({
    isMilestoneModalOpen: false,
    isAddEventModalOpen: false,
    isSidebarOpen: true,
    selectedGoalId: null,
    selectedMilestoneId: null,
    editingEventId: null,
    editingMilestoneId: null,
    viewingEventId: null,
  });

  const openMilestoneModal = (milestoneId?: string, goalId?: string) => {
    setState(prev => ({
      ...prev,
      isMilestoneModalOpen: true,
      editingMilestoneId: milestoneId || null,
      selectedGoalId: goalId || prev.selectedGoalId,
    }));
  };

  const closeMilestoneModal = () => {
    setState(prev => ({
      ...prev,
      isMilestoneModalOpen: false,
      editingMilestoneId: null,
    }));
  };

  const openAddEventModal = (eventId?: string) => {
    setState(prev => ({
      ...prev,
      isAddEventModalOpen: true,
      editingEventId: eventId || null,
    }));
  };

  const closeAddEventModal = () => {
    setState(prev => ({
      ...prev,
      isAddEventModalOpen: false,
      editingEventId: null,
    }));
  };

  const openEventFullScreen = (eventId: string) => {
    setState(prev => ({
      ...prev,
      viewingEventId: eventId,
      selectedGoalId: eventId,
    }));
  };

  const closeEventFullScreen = () => {
    setState(prev => ({
      ...prev,
      viewingEventId: null,
    }));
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
        openMilestoneModal,
        closeMilestoneModal,
        openAddEventModal,
        closeAddEventModal,
        openEventFullScreen,
        closeEventFullScreen,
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
