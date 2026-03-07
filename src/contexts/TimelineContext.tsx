'use client';

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  ReactNode,
  useCallback,
  useMemo,
} from 'react';
import {
  Task,
  Section,
  Subtask,
  Milestone,
  TaskWithMilestones,
  TaskWithSubtasks,
  TaskWithAll,
  Goal,
  GoalWithMilestones,
} from '@/types/goals';
import { tasksApi, sectionsApi, subtasksApi, milestonesApi, goalsApi, ApiError } from '@/lib/api';

interface TimelineState {
  tasks: Task[];
  sections: Section[];
  subtasks: Subtask[];
  milestones: Milestone[];
  goals: Goal[];
  loading: boolean;
  error: string | null;
}

type TimelineHydrationPayload = Pick<
  TimelineState,
  'tasks' | 'sections' | 'subtasks' | 'milestones' | 'goals'
>;

type TimelineAction =
  | { type: 'HYDRATE_DATA'; payload: TimelineHydrationPayload }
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
  getTasks: () => Task[];
  getTaskById: (id: string) => Task | undefined;
  getTasksWithMilestones: () => TaskWithMilestones[];
  getTasksWithSubtasks: () => TaskWithSubtasks[];
  getTasksWithAll: () => TaskWithAll[];
  getTasksBySection: (sectionId: string | null) => Task[];
  isTaskBlocked: (taskId: string) => boolean;
  getBlockingTasks: (taskId: string) => Task[];
  toggleTaskComplete: (taskId: string) => Promise<void>;
  getSections: () => Section[];
  getSectionById: (id: string) => Section | undefined;
  getSubtasks: () => Subtask[];
  getSubtasksByTaskId: (taskId: string) => Subtask[];
  toggleSubtaskComplete: (subtaskId: string) => Promise<void>;
  getMilestones: () => Milestone[];
  getMilestonesByTaskId: (taskId: string) => Milestone[];
  getGoalsWithMilestones: () => GoalWithMilestones[];
  getGoalById: (id: string) => Goal | undefined;
  getMilestonesByGoalId: (goalId: string) => Milestone[];
}

const TimelineContext = createContext<TimelineContextType | undefined>(undefined);

const initialState: TimelineState = {
  tasks: [],
  sections: [],
  subtasks: [],
  milestones: [],
  goals: [],
  loading: true,
  error: null,
};

function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((left, right) => left.order - right.order);
}

function timelineReducer(state: TimelineState, action: TimelineAction): TimelineState {
  switch (action.type) {
    case 'HYDRATE_DATA':
      return {
        ...state,
        tasks: action.payload.tasks,
        sections: action.payload.sections,
        subtasks: action.payload.subtasks,
        milestones: action.payload.milestones,
        goals: action.payload.goals,
      };
    case 'ADD_TASK':
      return { ...state, tasks: [...state.tasks, action.payload] };
    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map((task) => (task.id === action.payload.id ? action.payload : task)),
      };
    case 'DELETE_TASK':
      return {
        ...state,
        tasks: state.tasks.filter((task) => task.id !== action.payload),
        subtasks: state.subtasks.filter((subtask) => subtask.taskId !== action.payload),
        milestones: state.milestones.filter((milestone) => milestone.taskId !== action.payload),
      };
    case 'ADD_SECTION':
      return { ...state, sections: [...state.sections, action.payload] };
    case 'UPDATE_SECTION':
      return {
        ...state,
        sections: state.sections.map((section) =>
          section.id === action.payload.id ? action.payload : section
        ),
      };
    case 'DELETE_SECTION':
      return {
        ...state,
        sections: state.sections.filter((section) => section.id !== action.payload),
      };
    case 'ADD_SUBTASK':
      return { ...state, subtasks: [...state.subtasks, action.payload] };
    case 'UPDATE_SUBTASK':
      return {
        ...state,
        subtasks: state.subtasks.map((subtask) =>
          subtask.id === action.payload.id ? action.payload : subtask
        ),
      };
    case 'DELETE_SUBTASK':
      return {
        ...state,
        subtasks: state.subtasks.filter((subtask) => subtask.id !== action.payload),
      };
    case 'ADD_MILESTONE':
      return { ...state, milestones: [...state.milestones, action.payload] };
    case 'UPDATE_MILESTONE':
      return {
        ...state,
        milestones: state.milestones.map((milestone) =>
          milestone.id === action.payload.id ? action.payload : milestone
        ),
      };
    case 'DELETE_MILESTONE':
      return {
        ...state,
        milestones: state.milestones.filter((milestone) => milestone.id !== action.payload),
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
  const [state, dispatch] = useReducer(timelineReducer, initialState);

  const refreshData = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      const [tasks, sections, subtasks, milestones, goals] = await Promise.all([
        tasksApi.getAll().catch(() => [] as Task[]),
        sectionsApi.getAll().catch(() => [] as Section[]),
        subtasksApi.getAll().catch(() => [] as Subtask[]),
        milestonesApi.getAll(),
        goalsApi.getAll(),
      ]);

      dispatch({
        type: 'HYDRATE_DATA',
        payload: {
          tasks,
          sections,
          subtasks,
          milestones,
          goals,
        },
      });
    } catch (error) {
      const message =
        error instanceof ApiError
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
    void refreshData();
  }, [refreshData]);

  const tasksById = useMemo(() => {
    return new Map(state.tasks.map((task) => [task.id, task]));
  }, [state.tasks]);

  const goalsById = useMemo(() => {
    return new Map(state.goals.map((goal) => [goal.id, goal]));
  }, [state.goals]);

  const sectionsById = useMemo(() => {
    return new Map(state.sections.map((section) => [section.id, section]));
  }, [state.sections]);

  const sortedSections = useMemo(() => {
    return sortByOrder(state.sections);
  }, [state.sections]);

  const subtasksByTaskId = useMemo(() => {
    const map = new Map<string, Subtask[]>();

    for (const subtask of state.subtasks) {
      const currentSubtasks = map.get(subtask.taskId) ?? [];
      currentSubtasks.push(subtask);
      map.set(subtask.taskId, currentSubtasks);
    }

    for (const [taskId, subtasks] of map.entries()) {
      map.set(taskId, sortByOrder(subtasks));
    }

    return map;
  }, [state.subtasks]);

  const milestonesByTaskId = useMemo(() => {
    const map = new Map<string, Milestone[]>();

    for (const milestone of state.milestones) {
      const currentMilestones = map.get(milestone.taskId) ?? [];
      currentMilestones.push(milestone);
      map.set(milestone.taskId, currentMilestones);
    }

    for (const [taskId, milestones] of map.entries()) {
      map.set(taskId, sortByOrder(milestones));
    }

    return map;
  }, [state.milestones]);

  const milestonesByGoalId = useMemo(() => {
    const map = new Map<string, Milestone[]>();

    for (const milestone of state.milestones) {
      const legacyGoalId = (milestone as { goalId?: string }).goalId;
      const ownerId = legacyGoalId ?? milestone.taskId;
      const currentMilestones = map.get(ownerId) ?? [];
      currentMilestones.push(milestone);
      map.set(ownerId, currentMilestones);
    }

    for (const [goalId, milestones] of map.entries()) {
      map.set(goalId, sortByOrder(milestones));
    }

    return map;
  }, [state.milestones]);

  const tasksBySection = useMemo(() => {
    const map = new Map<string | null, Task[]>();

    for (const task of state.tasks) {
      const sectionId = task.sectionId ?? null;
      const currentTasks = map.get(sectionId) ?? [];
      currentTasks.push(task);
      map.set(sectionId, currentTasks);
    }

    for (const [sectionId, tasks] of map.entries()) {
      map.set(sectionId, sortByOrder(tasks));
    }

    return map;
  }, [state.tasks]);

  const blockingTasksByTaskId = useMemo(() => {
    const map = new Map<string, Task[]>();

    for (const task of state.tasks) {
      const blockingTasks = task.dependencies
        .map((dependencyId) => tasksById.get(dependencyId))
        .filter((dependency): dependency is Task => Boolean(dependency) && !dependency.completed);

      map.set(task.id, blockingTasks);
    }

    return map;
  }, [state.tasks, tasksById]);

  const tasksWithMilestones = useMemo(() => {
    return state.tasks.map((task) => ({
      ...task,
      milestones: milestonesByTaskId.get(task.id) ?? [],
    }));
  }, [state.tasks, milestonesByTaskId]);

  const tasksWithSubtasks = useMemo(() => {
    return state.tasks.map((task) => ({
      ...task,
      subtasks: subtasksByTaskId.get(task.id) ?? [],
    }));
  }, [state.tasks, subtasksByTaskId]);

  const tasksWithAll = useMemo(() => {
    return state.tasks.map((task) => ({
      ...task,
      milestones: milestonesByTaskId.get(task.id) ?? [],
      subtasks: subtasksByTaskId.get(task.id) ?? [],
    }));
  }, [state.tasks, milestonesByTaskId, subtasksByTaskId]);

  const goalsWithMilestones = useMemo(() => {
    return state.goals.map((goal) => ({
      ...goal,
      milestones: milestonesByGoalId.get(goal.id) ?? [],
    }));
  }, [state.goals, milestonesByGoalId]);

  const getTasks = useCallback((): Task[] => {
    return state.tasks;
  }, [state.tasks]);

  const getTaskById = useCallback((id: string): Task | undefined => {
    return tasksById.get(id);
  }, [tasksById]);

  const getTasksWithMilestones = useCallback((): TaskWithMilestones[] => {
    return tasksWithMilestones;
  }, [tasksWithMilestones]);

  const getTasksWithSubtasks = useCallback((): TaskWithSubtasks[] => {
    return tasksWithSubtasks;
  }, [tasksWithSubtasks]);

  const getTasksWithAll = useCallback((): TaskWithAll[] => {
    return tasksWithAll;
  }, [tasksWithAll]);

  const getTasksBySection = useCallback((sectionId: string | null): Task[] => {
    return tasksBySection.get(sectionId) ?? [];
  }, [tasksBySection]);

  const isTaskBlocked = useCallback((taskId: string): boolean => {
    return (blockingTasksByTaskId.get(taskId) ?? []).length > 0;
  }, [blockingTasksByTaskId]);

  const getBlockingTasks = useCallback((taskId: string): Task[] => {
    return blockingTasksByTaskId.get(taskId) ?? [];
  }, [blockingTasksByTaskId]);

  const toggleTaskComplete = useCallback(async (taskId: string): Promise<void> => {
    const task = tasksById.get(taskId);
    if (!task) {
      return;
    }

    try {
      const updatedTask = await tasksApi.toggleComplete(taskId, !task.completed);
      dispatch({ type: 'UPDATE_TASK', payload: updatedTask });
    } catch (error) {
      console.error('Failed to toggle task completion:', error);
      throw error;
    }
  }, [tasksById]);

  const getSections = useCallback((): Section[] => {
    return sortedSections;
  }, [sortedSections]);

  const getSectionById = useCallback((id: string): Section | undefined => {
    return sectionsById.get(id);
  }, [sectionsById]);

  const getSubtasks = useCallback((): Subtask[] => {
    return state.subtasks;
  }, [state.subtasks]);

  const getSubtasksByTaskId = useCallback((taskId: string): Subtask[] => {
    return subtasksByTaskId.get(taskId) ?? [];
  }, [subtasksByTaskId]);

  const toggleSubtaskComplete = useCallback(async (subtaskId: string): Promise<void> => {
    const subtask = state.subtasks.find((currentSubtask) => currentSubtask.id === subtaskId);
    if (!subtask) {
      return;
    }

    try {
      const updatedSubtask = await subtasksApi.toggleComplete(subtaskId, !subtask.completed);
      dispatch({ type: 'UPDATE_SUBTASK', payload: updatedSubtask });
    } catch (error) {
      console.error('Failed to toggle subtask completion:', error);
      throw error;
    }
  }, [state.subtasks]);

  const getMilestones = useCallback((): Milestone[] => {
    return state.milestones;
  }, [state.milestones]);

  const getMilestonesByTaskId = useCallback((taskId: string): Milestone[] => {
    return milestonesByTaskId.get(taskId) ?? [];
  }, [milestonesByTaskId]);

  const getGoalsWithMilestones = useCallback((): GoalWithMilestones[] => {
    return goalsWithMilestones;
  }, [goalsWithMilestones]);

  const getGoalById = useCallback((id: string): Goal | undefined => {
    return goalsById.get(id);
  }, [goalsById]);

  const getMilestonesByGoalId = useCallback((goalId: string): Milestone[] => {
    return milestonesByGoalId.get(goalId) ?? [];
  }, [milestonesByGoalId]);

  const value = useMemo<TimelineContextType>(() => ({
    ...state,
    dispatch,
    refreshData,
    getTasks,
    getTaskById,
    getTasksWithMilestones,
    getTasksWithSubtasks,
    getTasksWithAll,
    getTasksBySection,
    isTaskBlocked,
    getBlockingTasks,
    toggleTaskComplete,
    getSections,
    getSectionById,
    getSubtasks,
    getSubtasksByTaskId,
    toggleSubtaskComplete,
    getMilestones,
    getMilestonesByTaskId,
    getGoalsWithMilestones,
    getGoalById,
    getMilestonesByGoalId,
  }), [
    state,
    refreshData,
    getTasks,
    getTaskById,
    getTasksWithMilestones,
    getTasksWithSubtasks,
    getTasksWithAll,
    getTasksBySection,
    isTaskBlocked,
    getBlockingTasks,
    toggleTaskComplete,
    getSections,
    getSectionById,
    getSubtasks,
    getSubtasksByTaskId,
    toggleSubtaskComplete,
    getMilestones,
    getMilestonesByTaskId,
    getGoalsWithMilestones,
    getGoalById,
    getMilestonesByGoalId,
  ]);

  return <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>;
}

export function useTimeline() {
  const context = useContext(TimelineContext);
  if (context === undefined) {
    throw new Error('useTimeline must be used within a TimelineProvider');
  }
  return context;
}
