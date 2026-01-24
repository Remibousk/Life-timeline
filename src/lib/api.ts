import { Task, Section, Subtask, Milestone, Goal } from '@/types/goals';
import { 
  TaskInput, TaskUpdate, 
  SectionInput, SectionUpdate, 
  SubtaskInput, SubtaskUpdate,
  MilestoneInput, MilestoneUpdate,
  GoalInput, GoalUpdate 
} from './schemas';

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new ApiError(
      error.error || 'Request failed',
      response.status,
      error.details
    );
  }
  return response.json();
}

// ============ Tasks API ============
export const tasksApi = {
  async getAll(): Promise<Task[]> {
    const response = await fetch('/api/tasks');
    return handleResponse<Task[]>(response);
  },

  async getById(id: string): Promise<Task> {
    const response = await fetch(`/api/tasks/${id}`);
    return handleResponse<Task>(response);
  },

  async create(data: TaskInput): Promise<Task> {
    const response = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Task>(response);
  },

  async update(id: string, data: TaskUpdate): Promise<Task> {
    const response = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Task>(response);
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/tasks/${id}`, {
      method: 'DELETE',
    });
    await handleResponse<{ success: boolean }>(response);
  },

  async toggleComplete(id: string, completed: boolean): Promise<Task> {
    const response = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      }),
    });
    return handleResponse<Task>(response);
  },
};

// ============ Sections API ============
export const sectionsApi = {
  async getAll(): Promise<Section[]> {
    const response = await fetch('/api/sections');
    return handleResponse<Section[]>(response);
  },

  async getById(id: string): Promise<Section> {
    const response = await fetch(`/api/sections/${id}`);
    return handleResponse<Section>(response);
  },

  async create(data: SectionInput): Promise<Section> {
    const response = await fetch('/api/sections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Section>(response);
  },

  async update(id: string, data: SectionUpdate): Promise<Section> {
    const response = await fetch(`/api/sections/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Section>(response);
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/sections/${id}`, {
      method: 'DELETE',
    });
    await handleResponse<{ success: boolean }>(response);
  },
};

// ============ Subtasks API ============
export const subtasksApi = {
  async getAll(taskId?: string): Promise<Subtask[]> {
    const url = taskId ? `/api/subtasks?taskId=${taskId}` : '/api/subtasks';
    const response = await fetch(url);
    return handleResponse<Subtask[]>(response);
  },

  async getById(id: string): Promise<Subtask> {
    const response = await fetch(`/api/subtasks/${id}`);
    return handleResponse<Subtask>(response);
  },

  async create(data: SubtaskInput): Promise<Subtask> {
    const response = await fetch('/api/subtasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Subtask>(response);
  },

  async update(id: string, data: SubtaskUpdate): Promise<Subtask> {
    const response = await fetch(`/api/subtasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Subtask>(response);
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/subtasks/${id}`, {
      method: 'DELETE',
    });
    await handleResponse<{ success: boolean }>(response);
  },

  async toggleComplete(id: string, completed: boolean): Promise<Subtask> {
    const response = await fetch(`/api/subtasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        completed,
        completedAt: completed ? new Date().toISOString() : null,
      }),
    });
    return handleResponse<Subtask>(response);
  },
};

// ============ Milestones API ============
export const milestonesApi = {
  async getAll(taskId?: string): Promise<Milestone[]> {
    const url = taskId ? `/api/milestones?taskId=${taskId}` : '/api/milestones';
    const response = await fetch(url);
    return handleResponse<Milestone[]>(response);
  },

  async getById(id: string): Promise<Milestone> {
    const response = await fetch(`/api/milestones/${id}`);
    return handleResponse<Milestone>(response);
  },

  async create(data: MilestoneInput): Promise<Milestone> {
    const response = await fetch('/api/milestones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Milestone>(response);
  },

  async update(id: string, data: MilestoneUpdate): Promise<Milestone> {
    const response = await fetch(`/api/milestones/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Milestone>(response);
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/milestones/${id}`, {
      method: 'DELETE',
    });
    await handleResponse<{ success: boolean }>(response);
  },
};

// ============ Legacy Goals API (for backward compatibility) ============
export const goalsApi = {
  async getAll(): Promise<Goal[]> {
    const response = await fetch('/api/goals');
    return handleResponse<Goal[]>(response);
  },

  async getById(id: string): Promise<Goal> {
    const response = await fetch(`/api/goals/${id}`);
    return handleResponse<Goal>(response);
  },

  async create(data: GoalInput): Promise<Goal> {
    const response = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Goal>(response);
  },

  async update(id: string, data: GoalUpdate): Promise<Goal> {
    const response = await fetch(`/api/goals/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return handleResponse<Goal>(response);
  },

  async delete(id: string): Promise<void> {
    const response = await fetch(`/api/goals/${id}`, {
      method: 'DELETE',
    });
    await handleResponse<{ success: boolean }>(response);
  },
};

// ============ Calendar Sync API ============
export const syncApi = {
  async pushToGoogle(taskIds: string[]): Promise<{ message: string; results: { taskId: string; success: boolean; googleEventId?: string; error?: string }[] }> {
    const response = await fetch('/api/sync/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskIds }),
    });
    return handleResponse(response);
  },

  async pullFromGoogle(timeMin: string, timeMax: string): Promise<{ message: string; newTasksCount: number; skippedCount: number }> {
    const response = await fetch('/api/sync/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeMin, timeMax }),
    });
    return handleResponse(response);
  },
};

export { ApiError };
