// Task types for the task list system

// Task interface - the primary entity (formerly Goal)
export interface Task {
  id: string;
  title: string;
  description: string;
  startDate?: string | null;  // Optional ISO date string - if set with targetDate, shows on timeline
  targetDate?: string | null; // Optional ISO date string - "due date" concept
  completed: boolean;         // Simple boolean instead of status
  completedAt?: string | null; // ISO date string - when actually completed
  sectionId?: string | null;  // For grouping into sections
  dependencies: string[];     // IDs of tasks this task is blocked by
  color?: string;             // Hex color code
  tags: string[];
  notes?: string;
  order: number;              // For drag reordering within sections
  createdAt: string;
  updatedAt: string;
}

// Section interface for grouping tasks
export interface Section {
  id: string;
  title: string;
  order: number;
  collapsed: boolean;
  createdAt: string;
  updatedAt: string;
}

// Subtask interface for breaking down tasks
export interface Subtask {
  id: string;
  taskId: string;             // Parent task ID
  title: string;
  completed: boolean;
  completedAt?: string | null;
  order: number;              // Order within parent task
  createdAt: string;
  updatedAt: string;
}

// Milestone interface - marks significant progress points on dated tasks (shown on timeline)
export interface Milestone {
  id: string;
  taskId: string;             // Parent task ID (renamed from goalId)
  title: string;
  description: string;
  dueDate: string;            // ISO date string
  completedDate?: string | null; // ISO date string
  completed: boolean;         // Simple boolean instead of status
  notes?: string;
  order: number;              // Display order within the task
  createdAt: string;
  updatedAt: string;
}

// Combined types
export interface TaskWithMilestones extends Task {
  milestones: Milestone[];
}

export interface TaskWithSubtasks extends Task {
  subtasks: Subtask[];
}

export interface TaskWithAll extends Task {
  milestones: Milestone[];
  subtasks: Subtask[];
}

// View types
export type ViewType = 'timeline' | 'list' | 'calendar' | 'completed';

export interface TimelineZoomLevel {
  scale: number; // pixels per day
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
  sectionId?: string | null; // Filter by section
}

// Legacy type aliases for backward compatibility during migration
export type GoalStatus = 'not-started' | 'in-progress' | 'completed' | 'on-hold' | 'cancelled';
export type GoalCategory = 'education' | 'work' | 'personal' | 'health' | 'finance' | 'relationships' | 'travel' | 'other';

// Legacy Goal interface - maps to Task for backward compatibility
export interface Goal {
  id: string;
  title: string;
  description: string;
  startDate: string;
  targetDate: string;
  actualEndDate?: string | null;
  color?: string;
  tags: string[];
  notes?: string;
  dependencies?: string[];
  createdAt: string;
  updatedAt: string;
  status?: GoalStatus;
  category?: GoalCategory;
  progress?: number;
  priority?: 'low' | 'medium' | 'high';
  googleCalendarSync?: boolean; // Whether to sync this event to Google Calendar
}

export interface GoalWithMilestones extends Goal {
  milestones: Milestone[];
}
