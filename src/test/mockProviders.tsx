'use client';

import React, { useCallback, useMemo, useState, type ReactNode } from 'react';
import { TooltipProvider } from '@remos/ui';
import {
  TimelineContext,
  type TimelineContextType,
} from '@/contexts/TimelineContext';
import {
  ViewContext,
  ZOOM_LEVELS,
  type ViewContextType,
} from '@/contexts/ViewContext';
import {
  UIContext,
  type UIContextType,
  type UIState,
} from '@/contexts/UIContext';
import type {
  FilterState,
  Section,
  Task,
  TaskWithChildren,
  TimelineZoomLevel,
  ViewType,
} from '@/types/goals';
import type {
  SectionInput,
  SectionUpdate,
  TaskInput,
  TaskUpdate,
} from '@/lib/schemas';

export interface MockTimelineProviderProps {
  children: ReactNode;
  initialTasks?: Task[];
  initialSections?: Section[];
  loading?: boolean;
  isRefreshing?: boolean;
  error?: string | null;
  onRefreshData?: () => Promise<void> | void;
  onCreateTask?: (data: TaskInput, created: Task) => Promise<void> | void;
  onUpdateTask?: (id: string, data: TaskUpdate, updated: Task) => Promise<void> | void;
  onDeleteTask?: (id: string) => Promise<void> | void;
  onToggleTaskComplete?: (taskId: string, nextCompleted: boolean) => Promise<void> | void;
  onCreateSection?: (data: SectionInput, created: Section) => Promise<void> | void;
  onUpdateSection?: (id: string, data: SectionUpdate, updated: Section) => Promise<void> | void;
  onDeleteSection?: (id: string) => Promise<void> | void;
}

export function MockTimelineProvider({
  children,
  initialTasks = [],
  initialSections = [],
  loading = false,
  isRefreshing = false,
  error = null,
  onRefreshData,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onToggleTaskComplete,
  onCreateSection,
  onUpdateSection,
  onDeleteSection,
}: MockTimelineProviderProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [sections, setSections] = useState<Section[]>(initialSections);

  const taskMap = useMemo(() => {
    const map = new Map<string, Task>();
    for (const task of tasks) map.set(task.id, task);
    return map;
  }, [tasks]);

  const childrenByParentId = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.parentId) continue;
      const list = map.get(task.parentId);
      if (list) list.push(task);
      else map.set(task.parentId, [task]);
    }
    for (const list of map.values()) list.sort((a, b) => a.order - b.order);
    return map;
  }, [tasks]);

  const rootTasks = useMemo(() => tasks.filter((t) => !t.parentId), [tasks]);

  const timelineTasks = useMemo<TaskWithChildren[]>(
    () =>
      rootTasks
        .filter((t) => Boolean(t.startDate || t.targetDate))
        .map((task) => ({
          ...task,
          children: childrenByParentId.get(task.id) ?? [],
        })),
    [rootTasks, childrenByParentId]
  );

  const sortedSections = useMemo(
    () => [...sections].sort((a, b) => a.order - b.order),
    [sections]
  );

  const sectionMap = useMemo(() => {
    const map = new Map<string, Section>();
    for (const section of sections) map.set(section.id, section);
    return map;
  }, [sections]);

  const refreshData = useCallback(async () => {
    await onRefreshData?.();
  }, [onRefreshData]);

  const createTask = useCallback(
    async (data: TaskInput): Promise<Task> => {
      const now = new Date().toISOString();
      const created: Task = {
        id: `mock-task-${Math.random().toString(36).slice(2, 9)}`,
        title: data.title,
        description: data.description ?? '',
        startDate: data.startDate ?? null,
        targetDate: data.targetDate ?? null,
        completed: data.completed ?? false,
        completedAt: data.completed ? now : null,
        parentId: data.parentId ?? null,
        sectionId: data.sectionId ?? null,
        dependencies: data.dependencies ?? [],
        color: data.color,
        tags: data.tags ?? [],
        notes: data.notes,
        order: data.order ?? tasks.length,
        googleCalendarSync: data.googleCalendarSync ?? false,
        createdAt: now,
        updatedAt: now,
      };
      await onCreateTask?.(data, created);
      setTasks((prev) => [...prev, created]);
      return created;
    },
    [onCreateTask, tasks.length]
  );

  const updateTask = useCallback(
    async (id: string, data: TaskUpdate): Promise<Task> => {
      const existing = taskMap.get(id);
      if (!existing) throw new Error(`Task ${id} not found`);
      const updated: Task = {
        ...existing,
        ...data,
        updatedAt: new Date().toISOString(),
      };
      await onUpdateTask?.(id, data, updated);
      setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
      return updated;
    },
    [onUpdateTask, taskMap]
  );

  const deleteTask = useCallback(
    async (id: string): Promise<void> => {
      await onDeleteTask?.(id);
      setTasks((prev) => {
        const deleted = new Set<string>([id]);
        let added = true;
        while (added) {
          added = false;
          for (const t of prev) {
            if (t.parentId && deleted.has(t.parentId) && !deleted.has(t.id)) {
              deleted.add(t.id);
              added = true;
            }
          }
        }
        return prev
          .filter((t) => !deleted.has(t.id))
          .map((t) =>
            t.dependencies.some((dep) => deleted.has(dep))
              ? { ...t, dependencies: t.dependencies.filter((dep) => !deleted.has(dep)) }
              : t
          );
      });
    },
    [onDeleteTask]
  );

  const createSection = useCallback(
    async (data: SectionInput): Promise<Section> => {
      const now = new Date().toISOString();
      const created: Section = {
        id: `mock-sec-${Math.random().toString(36).slice(2, 9)}`,
        title: data.title,
        order: data.order ?? sections.length,
        collapsed: data.collapsed ?? false,
        createdAt: now,
        updatedAt: now,
      };
      await onCreateSection?.(data, created);
      setSections((prev) => [...prev, created]);
      return created;
    },
    [onCreateSection, sections.length]
  );

  const updateSection = useCallback(
    async (id: string, data: SectionUpdate): Promise<Section> => {
      const existing = sectionMap.get(id);
      if (!existing) throw new Error(`Section ${id} not found`);
      const updated: Section = {
        ...existing,
        ...data,
        updatedAt: new Date().toISOString(),
      };
      await onUpdateSection?.(id, data, updated);
      setSections((prev) => prev.map((s) => (s.id === id ? updated : s)));
      return updated;
    },
    [onUpdateSection, sectionMap]
  );

  const deleteSection = useCallback(
    async (id: string): Promise<void> => {
      await onDeleteSection?.(id);
      setSections((prev) => prev.filter((s) => s.id !== id));
      setTasks((prev) =>
        prev.map((t) => (t.sectionId === id ? { ...t, sectionId: null } : t))
      );
    },
    [onDeleteSection]
  );

  const toggleTaskComplete = useCallback(
    async (taskId: string): Promise<void> => {
      const existing = taskMap.get(taskId);
      if (!existing) return;
      const nextCompleted = !existing.completed;
      await onToggleTaskComplete?.(taskId, nextCompleted);
      const now = new Date().toISOString();
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                completed: nextCompleted,
                completedAt: nextCompleted ? now : null,
                updatedAt: now,
              }
            : t
        )
      );
    },
    [onToggleTaskComplete, taskMap]
  );

  const value = useMemo<TimelineContextType>(
    () => ({
      tasks,
      sections,
      loading,
      isRefreshing,
      error,
      dispatch: () => {},
      refreshData,
      createTask,
      updateTask,
      deleteTask,
      createSection,
      updateSection,
      deleteSection,
      getTasks: () => tasks,
      getTaskById: (id) => taskMap.get(id),
      getRootTasks: () => rootTasks,
      getChildTasks: (parentId) => childrenByParentId.get(parentId) ?? [],
      getTimelineTasks: () => timelineTasks,
      getTasksBySection: (sectionId) =>
        rootTasks
          .filter((t) => (t.sectionId ?? null) === sectionId)
          .sort((a, b) => a.order - b.order),
      isTaskBlocked: (taskId) => {
        const task = taskMap.get(taskId);
        if (!task || task.dependencies.length === 0) return false;
        return task.dependencies.some((depId) => {
          const depTask = taskMap.get(depId);
          return depTask !== undefined && !depTask.completed;
        });
      },
      getBlockingTasks: (taskId) => {
        const task = taskMap.get(taskId);
        if (!task) return [];
        return task.dependencies
          .map((depId) => taskMap.get(depId))
          .filter((t): t is Task => t !== undefined && !t.completed);
      },
      toggleTaskComplete,
      getSections: () => sortedSections,
      getSectionById: (id) => sectionMap.get(id),
    }),
    [
      tasks,
      sections,
      loading,
      isRefreshing,
      error,
      refreshData,
      createTask,
      updateTask,
      deleteTask,
      createSection,
      updateSection,
      deleteSection,
      taskMap,
      rootTasks,
      childrenByParentId,
      timelineTasks,
      toggleTaskComplete,
      sortedSections,
      sectionMap,
    ]
  );

  return (
    <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>
  );
}

const DEFAULT_FILTERS: FilterState = {
  tags: [],
  searchQuery: undefined,
  dateRange: undefined,
  sectionId: undefined,
};

export interface MockViewProviderProps {
  children: ReactNode;
  initialView?: ViewType;
  initialFilters?: Partial<FilterState>;
  initialZoomLevel?: TimelineZoomLevel;
  onViewChange?: (view: ViewType) => void;
  onFiltersChange?: (filters: FilterState) => void;
}

export function MockViewProvider({
  children,
  initialView = 'timeline',
  initialFilters,
  initialZoomLevel = ZOOM_LEVELS[2],
  onViewChange,
  onFiltersChange,
}: MockViewProviderProps) {
  const [currentView, setCurrentViewState] = useState<ViewType>(initialView);
  const [filters, setFiltersState] = useState<FilterState>({
    ...DEFAULT_FILTERS,
    ...initialFilters,
  });
  const [zoomLevel, setZoomLevel] = useState<TimelineZoomLevel>(initialZoomLevel);

  const setCurrentView = useCallback(
    (view: ViewType) => {
      setCurrentViewState(view);
      onViewChange?.(view);
    },
    [onViewChange]
  );

  const setFilters = useCallback(
    (next: FilterState) => {
      setFiltersState(next);
      onFiltersChange?.(next);
    },
    [onFiltersChange]
  );

  const updateFilter = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFiltersState((prev) => {
        const next = { ...prev, [key]: value };
        onFiltersChange?.(next);
        return next;
      });
    },
    [onFiltersChange]
  );

  const clearFilters = useCallback(() => {
    setFiltersState(DEFAULT_FILTERS);
    onFiltersChange?.(DEFAULT_FILTERS);
  }, [onFiltersChange]);

  const zoomIn = useCallback(() => {
    setZoomLevel((prev) => {
      const next = ZOOM_LEVELS.find((z) => z.scale > prev.scale + 1e-6);
      return next ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
    });
  }, []);

  const zoomOut = useCallback(() => {
    setZoomLevel((prev) => {
      for (let i = ZOOM_LEVELS.length - 1; i >= 0; i--) {
        if (ZOOM_LEVELS[i].scale < prev.scale - 1e-6) {
          return ZOOM_LEVELS[i];
        }
      }
      return ZOOM_LEVELS[0];
    });
  }, []);

  const adjustZoom = useCallback((delta: number) => {
    setZoomLevel((prev) => {
      const minScale = ZOOM_LEVELS[0].scale;
      const maxScale = ZOOM_LEVELS[ZOOM_LEVELS.length - 1].scale;
      const factor = Math.exp(-delta * 0.003);
      const newScale = Math.max(minScale, Math.min(maxScale, prev.scale * factor));
      let closest = ZOOM_LEVELS[0];
      let closestDist = Math.abs(Math.log(newScale) - Math.log(ZOOM_LEVELS[0].scale));
      for (const level of ZOOM_LEVELS) {
        const dist = Math.abs(Math.log(newScale) - Math.log(level.scale));
        if (dist < closestDist) {
          closestDist = dist;
          closest = level;
        }
      }
      return {
        scale: newScale,
        label: closest.label,
        minGridUnit: closest.minGridUnit,
      };
    });
  }, []);

  const value = useMemo<ViewContextType>(
    () => ({
      currentView,
      setCurrentView,
      filters,
      setFilters,
      updateFilter,
      clearFilters,
      zoomLevel,
      setZoomLevel,
      zoomIn,
      zoomOut,
      adjustZoom,
      zoomLevels: ZOOM_LEVELS,
    }),
    [
      currentView,
      setCurrentView,
      filters,
      setFilters,
      updateFilter,
      clearFilters,
      zoomLevel,
      zoomIn,
      zoomOut,
      adjustZoom,
    ]
  );

  return <ViewContext.Provider value={value}>{children}</ViewContext.Provider>;
}

const DEFAULT_UI_STATE: UIState = {
  selectedTaskId: null,
  viewingEventId: null,
  parentEventId: null,
  isCreatingEvent: false,
  defaultSectionId: null,
  defaultParentId: null,
  defaultDate: null,
};

export interface MockUIProviderProps {
  children: ReactNode;
  initialState?: Partial<UIState>;
  onOpenAddEventModal?: UIContextType['openAddEventModal'];
  onOpenEventFullScreen?: UIContextType['openEventFullScreen'];
  onCloseEventFullScreen?: UIContextType['closeEventFullScreen'];
  onSelectTask?: UIContextType['selectTask'];
}

export function MockUIProvider({
  children,
  initialState,
  onOpenAddEventModal,
  onOpenEventFullScreen,
  onCloseEventFullScreen,
  onSelectTask,
}: MockUIProviderProps) {
  const [state, setState] = useState<UIState>({
    ...DEFAULT_UI_STATE,
    ...initialState,
  });

  const openAddEventModal = useCallback<UIContextType['openAddEventModal']>(
    (...args) => {
      const [sectionId, isSection, defaultDate, parentId] = args;
      onOpenAddEventModal?.(...args);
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
    [onOpenAddEventModal]
  );

  const openEventFullScreen = useCallback<UIContextType['openEventFullScreen']>(
    (...args) => {
      const [eventId, parentId] = args;
      onOpenEventFullScreen?.(...args);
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
    },
    [onOpenEventFullScreen]
  );

  const closeEventFullScreen = useCallback(() => {
    onCloseEventFullScreen?.();
    setState((prev) => ({
      ...prev,
      viewingEventId: null,
      parentEventId: null,
      isCreatingEvent: false,
      defaultSectionId: null,
      defaultParentId: null,
      defaultDate: null,
    }));
  }, [onCloseEventFullScreen]);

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

  const selectTask = useCallback(
    (taskId: string | null) => {
      onSelectTask?.(taskId);
      setState((prev) => ({ ...prev, selectedTaskId: taskId }));
    },
    [onSelectTask]
  );

  const value = useMemo<UIContextType>(
    () => ({
      ...state,
      openAddEventModal,
      openEventFullScreen,
      closeEventFullScreen,
      navigateToParentEvent,
      selectTask,
    }),
    [
      state,
      openAddEventModal,
      openEventFullScreen,
      closeEventFullScreen,
      navigateToParentEvent,
      selectTask,
    ]
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export interface MockAppProvidersProps {
  children: ReactNode;
  timeline?: Omit<MockTimelineProviderProps, 'children'>;
  view?: Omit<MockViewProviderProps, 'children'>;
  ui?: Omit<MockUIProviderProps, 'children'>;
}

export function MockAppProviders({
  children,
  timeline,
  view,
  ui,
}: MockAppProvidersProps) {
  return (
    <TooltipProvider delayDuration={0}>
      <MockTimelineProvider {...timeline}>
        <MockViewProvider {...view}>
          <MockUIProvider {...ui}>{children}</MockUIProvider>
        </MockViewProvider>
      </MockTimelineProvider>
    </TooltipProvider>
  );
}
