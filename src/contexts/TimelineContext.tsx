'use client';

import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  ReactNode,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useAuth } from '@clerk/nextjs';
import { Task, Section, TaskWithChildren } from '@/types/goals';
import { TaskInput, TaskUpdate, SectionInput, SectionUpdate } from '@/lib/schemas';
import { tasksApi, sectionsApi, ApiError } from '@/lib/api';

export interface TimelineState {
  tasks: Task[];
  sections: Section[];
  loading: boolean;
  isRefreshing: boolean;
  error: string | null;
}

export type TimelineAction =
  | { type: 'SET_TASKS'; payload: Task[] }
  | { type: 'SET_SECTIONS'; payload: Section[] }
  | { type: 'ADD_TASK'; payload: Task }
  | { type: 'UPDATE_TASK'; payload: Task }
  | { type: 'DELETE_TASK'; payload: string }
  | { type: 'ADD_SECTION'; payload: Section }
  | { type: 'UPDATE_SECTION'; payload: Section }
  | { type: 'DELETE_SECTION'; payload: string }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_REFRESHING'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null };

export interface TimelineContextType extends TimelineState {
  dispatch: React.Dispatch<TimelineAction>;
  refreshData: () => Promise<void>;

  createTask: (data: TaskInput) => Promise<Task>;
  updateTask: (id: string, data: TaskUpdate) => Promise<Task>;
  deleteTask: (id: string) => Promise<void>;
  createSection: (data: SectionInput) => Promise<Section>;
  updateSection: (id: string, data: SectionUpdate) => Promise<Section>;
  deleteSection: (id: string) => Promise<void>;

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

export const TimelineContext = createContext<TimelineContextType | undefined>(undefined);

function collectDescendantIds(tasks: Task[], rootId: string): Set<string> {
  const toDelete = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const task of tasks) {
      if (task.parentId && toDelete.has(task.parentId) && !toDelete.has(task.id)) {
        toDelete.add(task.id);
        added = true;
      }
    }
  }
  return toDelete;
}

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
        tasks: state.tasks.map((t) => (t.id === action.payload.id ? action.payload : t)),
      };
    case 'DELETE_TASK': {
      const deletedIds = collectDescendantIds(state.tasks, action.payload);
      return {
        ...state,
        tasks: state.tasks
          .filter((t) => !deletedIds.has(t.id))
          .map((t) =>
            t.dependencies.some((depId) => deletedIds.has(depId))
              ? { ...t, dependencies: t.dependencies.filter((depId) => !deletedIds.has(depId)) }
              : t
          ),
      };
    }
    case 'ADD_SECTION':
      return { ...state, sections: [...state.sections, action.payload] };
    case 'UPDATE_SECTION':
      return {
        ...state,
        sections: state.sections.map((s) => (s.id === action.payload.id ? action.payload : s)),
      };
    case 'DELETE_SECTION':
      return {
        ...state,
        sections: state.sections.filter((s) => s.id !== action.payload),
        tasks: state.tasks.map((t) =>
          t.sectionId === action.payload ? { ...t, sectionId: null } : t
        ),
      };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_REFRESHING':
      return { ...state, isRefreshing: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    default:
      return state;
  }
}

export function TimelineProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const hasLoadedOnceRef = useRef(false);
  const taskUpdateSeqRef = useRef<Map<string, number>>(new Map());

  const [state, dispatch] = useReducer(timelineReducer, {
    tasks: [],
    sections: [],
    loading: true,
    isRefreshing: false,
    error: null,
  });

  const refreshData = useCallback(async () => {
    const isInitialLoad = !hasLoadedOnceRef.current;
    try {
      if (isInitialLoad) {
        dispatch({ type: 'SET_LOADING', payload: true });
      } else {
        dispatch({ type: 'SET_REFRESHING', payload: true });
      }
      dispatch({ type: 'SET_ERROR', payload: null });

      const [tasks, sections] = await Promise.all([
        tasksApi.getAll(),
        sectionsApi.getAll(),
      ]);

      hasLoadedOnceRef.current = true;
      dispatch({ type: 'SET_TASKS', payload: tasks });
      dispatch({ type: 'SET_SECTIONS', payload: sections });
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
      dispatch({ type: 'SET_REFRESHING', payload: false });
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      hasLoadedOnceRef.current = false;
      dispatch({ type: 'SET_TASKS', payload: [] });
      dispatch({ type: 'SET_SECTIONS', payload: [] });
      dispatch({ type: 'SET_ERROR', payload: null });
      dispatch({ type: 'SET_LOADING', payload: false });
      return;
    }

    refreshData();
  }, [isLoaded, isSignedIn, refreshData]);

  // Normalized indexes for fast O(1) lookups
  const taskMap = useMemo(() => {
    const map = new Map<string, Task>();
    for (const task of state.tasks) {
      map.set(task.id, task);
    }
    return map;
  }, [state.tasks]);

  const childrenByParentId = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of state.tasks) {
      if (!task.parentId) continue;
      const list = map.get(task.parentId);
      if (list) {
        list.push(task);
      } else {
        map.set(task.parentId, [task]);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [state.tasks]);

  const rootTasks = useMemo(
    () => state.tasks.filter((t) => !t.parentId),
    [state.tasks]
  );

  const timelineTasks = useMemo<TaskWithChildren[]>(() => {
    return rootTasks
      .filter((t) => Boolean(t.startDate || t.targetDate))
      .map((task) => ({
        ...task,
        children: childrenByParentId.get(task.id) ?? [],
      }));
  }, [rootTasks, childrenByParentId]);

  const sortedSections = useMemo(
    () => [...state.sections].sort((a, b) => a.order - b.order),
    [state.sections]
  );

  const sectionMap = useMemo(() => {
    const map = new Map<string, Section>();
    for (const section of state.sections) {
      map.set(section.id, section);
    }
    return map;
  }, [state.sections]);

  // Direct API mutation helpers (avoid full-view unmount via refreshData)
  const createTask = useCallback(async (data: TaskInput): Promise<Task> => {
    const created = await tasksApi.create(data);
    dispatch({ type: 'ADD_TASK', payload: created });
    return created;
  }, []);

  const updateTask = useCallback(async (id: string, data: TaskUpdate): Promise<Task> => {
    const seq = (taskUpdateSeqRef.current.get(id) ?? 0) + 1;
    taskUpdateSeqRef.current.set(id, seq);

    const updated = await tasksApi.update(id, data);
    // Ignore stale out-of-order responses from earlier overlapping PUTs
    if (taskUpdateSeqRef.current.get(id) === seq) {
      dispatch({ type: 'UPDATE_TASK', payload: updated });
    }
    return updated;
  }, []);

  const deleteTask = useCallback(async (id: string): Promise<void> => {
    await tasksApi.delete(id);
    dispatch({ type: 'DELETE_TASK', payload: id });
  }, []);

  const createSection = useCallback(async (data: SectionInput): Promise<Section> => {
    const created = await sectionsApi.create(data);
    dispatch({ type: 'ADD_SECTION', payload: created });
    return created;
  }, []);

  const updateSection = useCallback(async (id: string, data: SectionUpdate): Promise<Section> => {
    const updated = await sectionsApi.update(id, data);
    dispatch({ type: 'UPDATE_SECTION', payload: updated });
    return updated;
  }, []);

  const deleteSection = useCallback(async (id: string): Promise<void> => {
    await sectionsApi.delete(id);
    dispatch({ type: 'DELETE_SECTION', payload: id });
  }, []);

  const getTasks = useCallback((): Task[] => state.tasks, [state.tasks]);

  const getTaskById = useCallback(
    (id: string): Task | undefined => taskMap.get(id),
    [taskMap]
  );

  const getRootTasks = useCallback((): Task[] => rootTasks, [rootTasks]);

  const getChildTasks = useCallback(
    (parentId: string): Task[] => childrenByParentId.get(parentId) ?? [],
    [childrenByParentId]
  );

  const getTimelineTasks = useCallback(
    (): TaskWithChildren[] => timelineTasks,
    [timelineTasks]
  );

  const getTasksBySection = useCallback(
    (sectionId: string | null): Task[] =>
      rootTasks
        .filter((t) => (t.sectionId ?? null) === sectionId)
        .sort((a, b) => a.order - b.order),
    [rootTasks]
  );

  const isTaskBlocked = useCallback(
    (taskId: string): boolean => {
      const task = taskMap.get(taskId);
      if (!task || task.dependencies.length === 0) return false;

      return task.dependencies.some((depId) => {
        const depTask = taskMap.get(depId);
        return depTask !== undefined && !depTask.completed;
      });
    },
    [taskMap]
  );

  const getBlockingTasks = useCallback(
    (taskId: string): Task[] => {
      const task = taskMap.get(taskId);
      if (!task) return [];

      return task.dependencies
        .map((depId) => taskMap.get(depId))
        .filter((t): t is Task => t !== undefined && !t.completed);
    },
    [taskMap]
  );

  const toggleTaskComplete = useCallback(
    async (taskId: string): Promise<void> => {
      const task = taskMap.get(taskId);
      if (!task) return;

      try {
        const updatedTask = await tasksApi.toggleComplete(taskId, !task.completed);
        dispatch({ type: 'UPDATE_TASK', payload: updatedTask });
      } catch (error) {
        console.error('Failed to toggle task completion:', error);
        throw error;
      }
    },
    [taskMap]
  );

  const getSections = useCallback((): Section[] => sortedSections, [sortedSections]);

  const getSectionById = useCallback(
    (id: string): Section | undefined => sectionMap.get(id),
    [sectionMap]
  );

  const value = useMemo<TimelineContextType>(
    () => ({
      ...state,
      dispatch,
      refreshData,
      createTask,
      updateTask,
      deleteTask,
      createSection,
      updateSection,
      deleteSection,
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
    }),
    [
      state,
      refreshData,
      createTask,
      updateTask,
      deleteTask,
      createSection,
      updateSection,
      deleteSection,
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
    ]
  );

  return <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>;
}

export function useTimeline() {
  const context = useContext(TimelineContext);
  if (context === undefined) {
    throw new Error('useTimeline must be used within a TimelineProvider');
  }
  return context;
}
