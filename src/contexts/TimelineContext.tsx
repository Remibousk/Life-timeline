'use client';

import React, { createContext, useContext, useReducer, useEffect, ReactNode, useCallback } from 'react';
import { Task, Section, TaskWithChildren } from '@/types/goals';
import { tasksApi, sectionsApi, ApiError } from '@/lib/api';

interface TimelineState {
  tasks: Task[];
  sections: Section[];
  loading: boolean;
  error: string | null;
}

type TimelineAction =
  | { type: 'SET_TASKS'; payload: Task[] }
  | { type: 'SET_SECTIONS'; payload: Section[] }
  | { type: 'ADD_TASK'; payload: Task }
  | { type: 'UPDATE_TASK'; payload: Task }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'ADD_SECTION'; payload: Section }
  | { type: 'UPDATE_SECTION'; payload: Section }
  | { type: 'DELETE_SECTION'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };

interface TimelineContextType extends TimelineState {
  dispatch: React.Dispatch<TimelineAction>;
  refreshData: () => Promise<void>;
  
  getTasks: () => Task[];
  getTaskById: (id: string) => Task | undefined;
  getRootTasks: () => Task[];
  getChildTasks: (parentId: string) => Task[];
  getTimelineTasks: () => TaskWithChildren[];
  getTasksBySection: (sectionId: string | null) => Task[];
  isTaskBlocked: (taskId: string) => boolean;
  getBlockingTasks: (taskId: string) => Task[];
  toggleTaskComplete: (taskId: string) => Promise<void>;
  
  getSections: () => Section[];
  getSectionById: (id: string) => Section | undefined;
}

const TimelineContext = createContext<TimelineContextType | undefined>(undefined);

function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'SET_TASKS':
      return { ...state, tasks: action.payload };
    case 'SET_SECTIONS':
      return { ...state, sections: action.payload };
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.payload] };
    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map(t => t.id === action.payload.id ? action.payload : t)
      };
    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter(t => t.id !== action.payload && t.parentId !== action.payload),
      };
    case 'ADD_SECTION':
      return { ...state, sections: [...state.sections, action.payload] };
    case 'UPDATE_SECTION':
      return {
        ...state,
        sections: state.sections.map(s => s.id === action.payload.id ? action.payload : s)
      };
    case 'DELETE_SECTION':
      return {
        ...state,
        sections: state.sections.filter(s => s.id !== action.payload)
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
    tasks: [],
    sections: [],
    loading: true,
    error: null,
  });

  const refreshData = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      const [tasks, sections] = await Promise.all([
        tasksApi.getAll().catch(() => [] as Task[]),
        sectionsApi.getAll().catch(() => [] as Section[]),
      ]);

      dispatch({ type: 'SET_TASKS', payload: tasks });
      dispatch({ type: 'SET_SECTIONS', payload: sections });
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
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const getTasks = useCallback((): Task[] => {
    return state.tasks;
  }, [state.tasks]);

  const getTaskById = useCallback((id: string): Task | undefined => {
    return state.tasks.find(t => t.id === id);
  }, [state.tasks]);

  const getRootTasks = useCallback((): Task[] => {
    return state.tasks.filter(t => !t.parentId);
  }, [state.tasks]);

  const getChildTasks = useCallback((parentId: string): Task[] => {
    return state.tasks
      .filter(t => t.parentId === parentId)
      .sort((a, b) => a.order - b.order);
  }, [state.tasks]);

  const getTimelineTasks = useCallback((): TaskWithChildren[] => {
    return state.tasks
      .filter(t => !t.parentId && t.startDate && t.targetDate)
      .map(task => ({
        ...task,
        children: state.tasks
          .filter(t => t.parentId === task.id)
          .sort((a, b) => a.order - b.order),
      }));
  }, [state.tasks]);

  const getTasksBySection = useCallback((sectionId: string | null): Task[] => {
    return state.tasks
      .filter(t => !t.parentId && t.sectionId === sectionId)
      .sort((a, b) => a.order - b.order);
  }, [state.tasks]);

  const isTaskBlocked = useCallback((taskId: string): boolean => {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task || task.dependencies.length === 0) return false;
    
    return task.dependencies.some(depId => {
      const depTask = state.tasks.find(t => t.id === depId);
      return depTask && !depTask.completed;
    });
  }, [state.tasks]);

  const getBlockingTasks = useCallback((taskId: string): Task[] => {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return [];
    
    return task.dependencies
      .map(depId => state.tasks.find(t => t.id === depId))
      .filter((t): t is Task => t !== undefined && !t.completed);
  }, [state.tasks]);

  const toggleTaskComplete = useCallback(async (taskId: string): Promise<void> => {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    
    try {
      const updatedTask = await tasksApi.toggleComplete(taskId, !task.completed);
      dispatch({ type: 'UPDATE_TASK', payload: updatedTask });
    } catch (error) {
      console.error('Failed to toggle task completion:', error);
      throw error;
    }
  }, [state.tasks]);

  const getSections = useCallback((): Section[] => {
    return state.sections.sort((a, b) => a.order - b.order);
  }, [state.sections]);

  const getSectionById = useCallback((id: string): Section | undefined => {
    return state.sections.find(s => s.id === id);
  }, [state.sections]);

  return (
    <TimelineContext.Provider
      value={{
        ...state,
        dispatch,
        refreshData,
        getTasks,
        getTaskById,
        getRootTasks,
        getChildTasks,
        getTimelineTasks,
        getTasksBySection,
        isTaskBlocked,
        getBlockingTasks,
        toggleTaskComplete,
        getSections,
        getSectionById,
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
