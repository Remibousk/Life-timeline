export interface Task {
  id: string;
  title: string;
  description: string;
  startDate?: string | null;
  targetDate?: string | null;
  completed: boolean;
  completedAt?: string | null;
  parentId?: string | null;
  sectionId?: string | null;
  dependencies: string[];
  color?: string;
  tags: string[];
  notes?: string;
  order: number;
  googleCalendarSync?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskWithChildren extends Task {
  children: Task[];
}

export interface Section {
  id: string;
  title: string;
  order: number;
  collapsed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ViewType = 'timeline' | 'list' | 'calendar' | 'completed';

export interface TimelineZoomLevel {
  scale: number;
  label: string;
  minGridUnit: 'day' | 'week' | 'month' | 'quarter' | 'year';
}

export interface FilterState {
  tags: string[];
  dateRange?: {
    start: string;
    end: string;
  };
  searchQuery?: string;
  sectionId?: string | null;
}
