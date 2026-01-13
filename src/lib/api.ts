import { Goal, Milestone } from '@/types/goals';
import { GoalInput, GoalUpdate, MilestoneInput, MilestoneUpdate } from './schemas';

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

// Goals API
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

// Milestones API
export const milestonesApi = {
  async getAll(goalId?: string): Promise<Milestone[]> {
    const url = goalId ? `/api/milestones?goalId=${goalId}` : '/api/milestones';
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

export { ApiError };
