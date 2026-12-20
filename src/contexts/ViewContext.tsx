'use client';

import React, {
  createContext,
  useContext,
  useState,
  ReactNode,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { ViewType, FilterState, TimelineZoomLevel } from '@/types/goals';

export const ZOOM_LEVELS: TimelineZoomLevel[] = [
  { scale: 0.5, label: 'Year', minGridUnit: 'year' },
  { scale: 2, label: 'Quarter', minGridUnit: 'quarter' },
  { scale: 8, label: 'Month', minGridUnit: 'month' },
  { scale: 32, label: 'Week', minGridUnit: 'week' },
  { scale: 100, label: 'Day', minGridUnit: 'day' },
];

const MIN_SCALE = ZOOM_LEVELS[0].scale;
const MAX_SCALE = ZOOM_LEVELS[ZOOM_LEVELS.length - 1].scale;

export interface ViewContextType {
  currentView: ViewType;
  setCurrentView: (view: ViewType) => void;
  filters: FilterState;
  setFilters: (filters: FilterState) => void;
  updateFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  clearFilters: () => void;
  zoomLevel: TimelineZoomLevel;
  setZoomLevel: (level: TimelineZoomLevel) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  adjustZoom: (delta: number) => void;
  zoomLevels: TimelineZoomLevel[];
}

export const ViewContext = createContext<ViewContextType | undefined>(undefined);

const defaultFilters: FilterState = {
  tags: [],
  searchQuery: undefined,
  dateRange: undefined,
  sectionId: undefined,
};

const VIEW_STORAGE_KEY = 'life-timeline.current-view';
const VIEW_STORAGE_EVENT = 'life-timeline:view-storage-change';

function getStoredViewSnapshot(): ViewType {
  if (typeof window === 'undefined') {
    return 'timeline';
  }

  try {
    const storedView = window.localStorage.getItem(VIEW_STORAGE_KEY);
    if (
      storedView === 'timeline' ||
      storedView === 'list' ||
      storedView === 'calendar' ||
      storedView === 'completed'
    ) {
      return storedView;
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing / restricted iframe)
  }

  return 'timeline';
}

function subscribeToStoredView(onStoreChange: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleChange = () => onStoreChange();

  window.addEventListener('storage', handleChange);
  window.addEventListener(VIEW_STORAGE_EVENT, handleChange);

  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(VIEW_STORAGE_EVENT, handleChange);
  };
}

export function ViewProvider({ children }: { children: ReactNode }) {
  const currentView = useSyncExternalStore(
    subscribeToStoredView,
    getStoredViewSnapshot,
    (): ViewType => 'timeline'
  );
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [zoomLevel, setZoomLevel] = useState<TimelineZoomLevel>(ZOOM_LEVELS[2]); // Default to Month

  const setCurrentView = useCallback((view: ViewType) => {
    try {
      window.localStorage.setItem(VIEW_STORAGE_KEY, view);
    } catch {
      // Ignore storage write errors
    }
    window.dispatchEvent(new Event(VIEW_STORAGE_EVENT));
  }, []);

  const updateFilter = useCallback(
    <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const clearFilters = useCallback(() => {
    setFilters(defaultFilters);
  }, []);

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
      // Exponential scaling stays strictly positive for any wheel delta
      const factor = Math.exp(-delta * 0.003);
      const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));

      let closestLevel = ZOOM_LEVELS[0];
      let closestDist = Math.abs(Math.log(newScale) - Math.log(ZOOM_LEVELS[0].scale));
      for (const level of ZOOM_LEVELS) {
        const dist = Math.abs(Math.log(newScale) - Math.log(level.scale));
        if (dist < closestDist) {
          closestDist = dist;
          closestLevel = level;
        }
      }

      return {
        scale: newScale,
        label: closestLevel.label,
        minGridUnit: closestLevel.minGridUnit,
      };
    });
  }, []);

  const value = useMemo(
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

export function useView() {
  const context = useContext(ViewContext);
  if (context === undefined) {
    throw new Error('useView must be used within a ViewProvider');
  }
  return context;
}
