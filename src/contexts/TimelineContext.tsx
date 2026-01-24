'use client';

import React, { createContext, useContext, useReducer, useEffect, ReactNode, useCallback } from 'react';
import { Task, Section, Subtask, Milestone, TaskWithMilestones, TaskWithSubtasks, TaskWithAll, Goal, GoalWithMilestones } from '@/types/goals';
import { tasksApi, sectionsApi, subtasksApi, milestonesApi, goalsApi, ApiError } from '@/lib/api';

interface TimelineState {
  tasks: Task[];
  sections: Section[];
  subtasks: Subtask[];
  milestones: Milestone[];
  // Legacy - keep goals for backward compatibility during migration
  goals: Goal[];
  loading: boolean;
  error: string | null;
}

type TimelineAction =
  | { type: 'SET_TASKS'; payload: Task[] }
  | { type: 'SET_SECTIONS'; payload: Section[] }
  | { type: 'SET_SUBTASKS'; payload: Subtask[] }
  | { type: 'SET_MILESTONES'; payload: Milestone[] }
  | { type: 'SET_GOALS'; payload: Goal[] }
  | { type: 'ADD_TASK'; payload: Task }
  | { type: 'UPDATE_TASK'; payload: Task }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'ADD_SECTION'; payload: Section }
  | { type: 'UPDATE_SECTION'; payload: Section }
  | { type: 'DELETE_SECTION'; payload: string }
  | { type: 'ADD_SUBTASK'; payload: Subtask }
  | { type: 'UPDATE_SUBTASK'; payload: Subtask }
  | { type: 'DELETE_SUBTASK'; payload: string }
  | { type: 'ADD_MILESTONE'; payload: Milestone }
  | { type: 'UPDATE_MILESTONE'; payload: Milestone }
  | { type: 'DELETE_MILESTONE'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };

interface TimelineContextType extends TimelineState {
  dispatch: React.Dispatch<TimelineAction>;
  refreshData: () => Promise<void>;
  
  // Task methods
  getTasks: () => Task[];
  getTaskById: (id: string) => Task | undefined;
  getTasksWithMilestones: () => TaskWithMilestones[];
  getTasksWithSubtasks: () => TaskWithSubtasks[];
  getTasksWithAll: () => TaskWithAll[];
  getTasksBySection: (sectionId: string | null) => Task[];
  isTaskBlocked: (taskId: string) => boolean;
  getBlockingTasks: (taskId: string) => Task[];
  toggleTaskComplete: (taskId: string) => Promise<void>;
  
  // Section methods
  getSections: () => Section[];
  getSectionById: (id: string) => Section | undefined;
  
  // Subtask methods
  getSubtasks: () => Subtask[];
  getSubtasksByTaskId: (taskId: string) => Subtask[];
  toggleSubtaskComplete: (subtaskId: string) => Promise<void>;
  
  // Milestone methods
  getMilestones: () => Milestone[];
  getMilestonesByTaskId: (taskId: string) => Milestone[];
  
  // Legacy methods for backward compatibility
  getGoalsWithMilestones: () => GoalWithMilestones[];
  getGoalById: (id: string) => Goal | undefined;
  getMilestonesByGoalId: (goalId: string) => Milestone[];
}

const TimelineContext = createContext<TimelineContextType | undefined>(undefined);

function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'SET_TASKS':
      return { ...state, tasks: action.payload };
    case 'SET_SECTIONS':
      return { ...state, sections: action.payload };
    case 'SET_SUBTASKS':
      return { ...state, subtasks: action.payload };
    case 'SET_MILESTONES':
      return { ...state, milestones: action.payload };
    case 'SET_GOALS':
      return { ...state, goals: action.payload };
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
        tasks: state.tasks.filter(t => t.id !== action.payload),
        subtasks: state.subtasks.filter(s => s.taskId !== action.payload),
        milestones: state.milestones.filter(m => m.taskId !== action.payload)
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
    case 'ADD_SUBTASK':
      return { ...state, subtasks: [...state.subtasks, action.payload] };
    case 'UPDATE_SUBTASK':
      return {
        ...state,
        subtasks: state.subtasks.map(s => s.id === action.payload.id ? action.payload : s)
      };
    case 'DELETE_SUBTASK':
      return {
        ...state,
        subtasks: state.subtasks.filter(s => s.id !== action.payload)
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
    tasks: [],
    sections: [],
    subtasks: [],
    milestones: [],
    goals: [],
    loading: true,
    error: null,
  });

  const refreshData = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      // Fetch all data in parallel
      const [tasks, sections, subtasks, milestones, goals] = await Promise.all([
        tasksApi.getAll().catch(() => [] as Task[]),
        sectionsApi.getAll().catch(() => [] as Section[]),
        subtasksApi.getAll().catch(() => [] as Subtask[]),
        milestonesApi.getAll(),
        goalsApi.getAll()
      ]);

      dispatch({ type: 'SET_TASKS', payload: tasks });
      dispatch({ type: 'SET_SECTIONS', payload: sections });
      dispatch({ type: 'SET_SUBTASKS', payload: subtasks });
      dispatch({ type: 'SET_MILESTONES', payload: milestones });
      dispatch({ type: 'SET_GOALS', payload: goals });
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

  // ============ Task Methods ============
  
  const getTasks = useCallback((): Task[] => {
    return state.tasks;
  }, [state.tasks]);

  const getTaskById = useCallback((id: string): Task | undefined => {
    return state.tasks.find(t => t.id === id);
  }, [state.tasks]);

  const getTasksWithMilestones = useCallback((): TaskWithMilestones[] => {
    return state.tasks.map(task => ({
      ...task,
      milestones: state.milestones
        .filter(m => m.taskId === task.id)
        .sort((a, b) => a.order - b.order)
    }));
  }, [state.tasks, state.milestones]);

  const getTasksWithSubtasks = useCallback((): TaskWithSubtasks[] => {
    return state.tasks.map(task => ({
      ...task,
      subtasks: state.subtasks
        .filter(s => s.taskId === task.id)
        .sort((a, b) => a.order - b.order)
    }));
  }, [state.tasks, state.subtasks]);

  const getTasksWithAll = useCallback((): TaskWithAll[] => {
    return state.tasks.map(task => ({
      ...task,
      milestones: state.milestones
        .filter(m => m.taskId === task.id)
        .sort((a, b) => a.order - b.order),
      subtasks: state.subtasks
        .filter(s => s.taskId === task.id)
        .sort((a, b) => a.order - b.order)
    }));
  }, [state.tasks, state.milestones, state.subtasks]);

  const getTasksBySection = useCallback((sectionId: string | null): Task[] => {
    return state.tasks
      .filter(t => t.sectionId === sectionId)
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

  // ============ Section Methods ============

  const getSections = useCallback((): Section[] => {
    return state.sections.sort((a, b) => a.order - b.order);
  }, [state.sections]);

  const getSectionById = useCallback((id: string): Section | undefined => {
    return state.sections.find(s => s.id === id);
  }, [state.sections]);

  // ============ Subtask Methods ============

  const getSubtasks = useCallback((): Subtask[] => {
    return state.subtasks;
  }, [state.subtasks]);

  const getSubtasksByTaskId = useCallback((taskId: string): Subtask[] => {
    return state.subtasks
      .filter(s => s.taskId === taskId)
      .sort((a, b) => a.order - b.order);
  }, [state.subtasks]);

  const toggleSubtaskComplete = useCallback(async (subtaskId: string): Promise<void> => {
    const subtask = state.subtasks.find(s => s.id === subtaskId);
    if (!subtask) return;
    
    try {
      const updatedSubtask = await subtasksApi.toggleComplete(subtaskId, !subtask.completed);
      dispatch({ type: 'UPDATE_SUBTASK', payload: updatedSubtask });
    } catch (error) {
      console.error('Failed to toggle subtask completion:', error);
      throw error;
    }
  }, [state.subtasks]);

  // ============ Milestone Methods ============

  const getMilestones = useCallback((): Milestone[] => {
    return state.milestones;
  }, [state.milestones]);

  const getMilestonesByTaskId = useCallback((taskId: string): Milestone[] => {
    return state.milestones
      .filter(m => m.taskId === taskId)
      .sort((a, b) => a.order - b.order);
  }, [state.milestones]);

  // ============ Legacy Methods ============

  const getGoalsWithMilestones = useCallback((): GoalWithMilestones[] => {
    return state.goals.map(goal => ({
      ...goal,
      milestones: state.milestones
        .filter(m => (m as { goalId?: string }).goalId === goal.id || m.taskId === goal.id)
        .sort((a, b) => a.order - b.order)
    }));
  }, [state.goals, state.milestones]);

  const getGoalById = useCallback((id: string): Goal | undefined => {
    return state.goals.find(g => g.id === id);
  }, [state.goals]);

  const getMilestonesByGoalId = useCallback((goalId: string): Milestone[] => {
    return state.milestones
      .filter(m => (m as { goalId?: string }).goalId === goalId || m.taskId === goalId)
      .sort((a, b) => a.order - b.order);
  }, [state.milestones]);

  return (
    <TimelineContext.Provider
      value={{
        ...state,
        dispatch,
        refreshData,
        // Task methods
        getTasks,
        getTaskById,
        getTasksWithMilestones,
        getTasksWithSubtasks,
        getTasksWithAll,
        getTasksBySection,
        isTaskBlocked,
        getBlockingTasks,
        toggleTaskComplete,
        // Section methods
        getSections,
        getSectionById,
        // Subtask methods
        getSubtasks,
        getSubtasksByTaskId,
        toggleSubtaskComplete,
        // Milestone methods
        getMilestones,
        getMilestonesByTaskId,
        // Legacy methods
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
