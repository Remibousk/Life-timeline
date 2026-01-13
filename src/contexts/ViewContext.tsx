'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';
import { ViewType, FilterState, TimelineZoomLevel } from '@/types/goals';

const ZOOM_LEVELS: TimelineZoomLevel[] = [
  { scale: 0.5, label: 'Year', minGridUnit: 'year' },
  { scale: 2, label: 'Quarter', minGridUnit: 'quarter' },
  { scale: 8, label: 'Month', minGridUnit: 'month' },
  { scale: 32, label: 'Week', minGridUnit: 'week' },
  { scale: 100, label: 'Day', minGridUnit: 'day' },
];

interface ViewContextType {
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

const ViewContext = createContext<ViewContextType | undefined>(undefined);

const defaultFilters: FilterState = {
  categories: [],
  statuses: [],
  tags: [],
  searchQuery: undefined,
  dateRange: undefined,
};

export function ViewProvider({ children }: { children: ReactNode }) {
  const [currentView, setCurrentView] = useState<ViewType>('timeline');
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [zoomLevel, setZoomLevel] = useState<TimelineZoomLevel>(ZOOM_LEVELS[2]); // Default to Month

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const clearFilters = () => {
    setFilters(defaultFilters);
  };

  const zoomIn = () => {
    const currentIndex = ZOOM_LEVELS.findIndex(z => z.scale === zoomLevel.scale);
    if (currentIndex < ZOOM_LEVELS.length - 1) {
      setZoomLevel(ZOOM_LEVELS[currentIndex + 1]);
    }
  };

  const zoomOut = () => {
    const currentIndex = ZOOM_LEVELS.findIndex(z => z.scale === zoomLevel.scale);
    if (currentIndex > 0) {
      setZoomLevel(ZOOM_LEVELS[currentIndex - 1]);
    }
  };

  const MIN_SCALE = ZOOM_LEVELS[0].scale;
  const MAX_SCALE = ZOOM_LEVELS[ZOOM_LEVELS.length - 1].scale;

  const adjustZoom = (delta: number) => {
    setZoomLevel(prev => {
      // Use exponential scaling for smooth feel
      const factor = 1 - delta * 0.003;
      const newScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      
      // Find the closest zoom level for the label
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
  };

  return (
    <ViewContext.Provider
      value={{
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
      }}
    >
      {children}
    </ViewContext.Provider>
  );
}

export function useView() {
  const context = useContext(ViewContext);
  if (context === undefined) {
    throw new Error('useView must be used within a ViewProvider');
  }
  return context;
}
