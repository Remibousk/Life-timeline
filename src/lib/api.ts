import { Task, Section } from '@/types/goals';
import { TaskInput, TaskUpdate, SectionInput, SectionUpdate } from './schemas';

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
