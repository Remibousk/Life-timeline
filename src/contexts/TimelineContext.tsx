'use client';

import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { Goal, Milestone, GoalWithMilestones } from '@/types/goals';
import { goalsApi, milestonesApi, ApiError } from '@/lib/api';

interface TimelineState {
  goals: Goal[];
  milestones: Milestone[];
  loading: boolean;
  error: string | null;
}

type TimelineAction =
  | { type: 'SET_GOALS'; payload: Goal[] }
  | { type: 'SET_MILESTONES'; payload: Milestone[] }
  | { type: 'ADD_GOAL'; payload: Goal }
  | { type: 'UPDATE_GOAL'; payload: Goal }
  | { type: 'DELETE_GOAL'; payload: string }
  | { type: 'ADD_MILESTONE'; payload: Milestone }
  | { type: 'UPDATE_MILESTONE'; payload: Milestone }
  | { type: 'DELETE_MILESTONE'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };

interface TimelineContextType extends TimelineState {
  dispatch: React.Dispatch<TimelineAction>;
  refreshData: () => Promise<void>;
  getGoalsWithMilestones: () => GoalWithMilestones[];
  getGoalById: (id: string) => Goal | undefined;
  getMilestonesByGoalId: (goalId: string) => Milestone[];
}

const TimelineContext = createContext<TimelineContextType | undefined>(undefined);

function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'SET_GOALS':
      return { ...state, goals: action.payload };
    case 'SET_MILESTONES':
      return { ...state, milestones: action.payload };
    case 'ADD_GOAL':
      return { ...state, goals: [...state.goals, action.payload] };
    case 'UPDATE_GOAL':
      return {
        ...state,
        goals: state.goals.map(g => g.id === action.payload.id ? action.payload : g)
      };
    case 'DELETE_GOAL':
      return {
        ...state,
        goals: state.goals.filter(g => g.id !== action.payload),
        milestones: state.milestones.filter(m => m.goalId !== action.payload)
      };
    case 'ADD_MILESTONE':
      return { ...state, milestones: [...state.milestones, action.payload] };
    case 'UPDATE_MILESTONE':
      return {
        ...state,
        milestones: state.milestones.map(m => m.id === action.payload.id ? action.payload : m)
      };
    case 'DELETE_MILESTONE':
      return {
        ...state,
        milestones: state.milestones.filter(m => m.id !== action.payload)
      };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    default:
      return state;
  }
}

export function TimelineProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(timelineReducer, {
    goals: [],
    milestones: [],
    loading: true,
    error: null,
  });

  const refreshData = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      const [goals, milestones] = await Promise.all([
        goalsApi.getAll(),
        milestonesApi.getAll()
      ]);

      dispatch({ type: 'SET_GOALS', payload: goals });
      dispatch({ type: 'SET_MILESTONES', payload: milestones });
    } catch (error) {
      const message = error instanceof ApiError 
        ? error.message 
        : error instanceof Error 
        ? error.message 
        : 'Unknown error';
      dispatch({ type: 'SET_ERROR', payload: message });
      console.error('Failed to fetch data:', error);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  const getGoalsWithMilestones = (): GoalWithMilestones[] => {
    return state.goals.map(goal => ({
      ...goal,
      milestones: state.milestones
        .filter(m => m.goalId === goal.id)
        .sort((a, b) => a.order - b.order)
    }));
  };

  const getGoalById = (id: string): Goal | undefined => {
    return state.goals.find(g => g.id === id);
  };

  const getMilestonesByGoalId = (goalId: string): Milestone[] => {
    return state.milestones
      .filter(m => m.goalId === goalId)
      .sort((a, b) => a.order - b.order);
  };

  return (
    <TimelineContext.Provider
      value={{
        ...state,
        dispatch,
        refreshData,
        getGoalsWithMilestones,
        getGoalById,
        getMilestonesByGoalId,
      }}
    >
      {children}
    </TimelineContext.Provider>
  );
}

export function useTimeline() {
  const context = useContext(TimelineContext);
  if (context === undefined) {
    throw new Error('useTimeline must be used within a TimelineProvider');
  }
  return context;
}
