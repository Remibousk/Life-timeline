// Legacy types kept for backward compatibility
export type GoalStatus = 'not-started' | 'in-progress' | 'completed' | 'on-hold' | 'cancelled';
export type GoalCategory = 'education' | 'work' | 'personal' | 'health' | 'finance' | 'relationships' | 'travel' | 'other';
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly' | null;

export interface Goal {
  id: string;
  title: string;
  description: string;
  startDate: string; // ISO date string
  targetDate: string; // ISO date string
  actualEndDate?: string; // ISO date string - when actually completed
  color?: string; // Hex color code
  tags: string[];
  notes?: string;
  dependencies?: string[]; // IDs of goals this depends on
  recurrence?: {
    frequency: RecurrenceFrequency;
    endDate?: string;
  };
  createdAt: string;
  updatedAt: string;
  // Legacy fields (optional, for backward compatibility)
  status?: GoalStatus;
  category?: GoalCategory;
  progress?: number;
  priority?: 'low' | 'medium' | 'high';
}

export interface Milestone {
  id: string;
  goalId: string; // Parent goal ID
  title: string;
  description: string;
  dueDate: string; // ISO date string
  completedDate?: string; // ISO date string
  status: GoalStatus;
  progress: number; // 0-100
  notes?: string;
  order: number; // Display order within the goal
  createdAt: string;
  updatedAt: string;
}

export interface GoalWithMilestones extends Goal {
  milestones: Milestone[];
}

export type ViewType = 'timeline' | 'list' | 'calendar';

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
  // Legacy fields (for backward compatibility)
  categories?: GoalCategory[];
  statuses?: GoalStatus[];
}
