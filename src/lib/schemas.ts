import { z } from 'zod';

// Legacy schemas kept for backward compatibility
export const goalStatusSchema = z.enum(['not-started', 'in-progress', 'completed', 'on-hold', 'cancelled']);
export const goalCategorySchema = z.enum(['education', 'work', 'personal', 'health', 'finance', 'relationships', 'travel', 'other']);
export const recurrenceFrequencySchema = z.enum(['daily', 'weekly', 'monthly', 'quarterly', 'yearly']).nullable();

export const goalSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string(),
  startDate: z.string().datetime(),
  targetDate: z.string().datetime(),
  actualEndDate: z.string().datetime().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  tags: z.array(z.string()),
  notes: z.string().optional(),
  dependencies: z.array(z.string().uuid()).optional(),
  recurrence: z.object({
    frequency: recurrenceFrequencySchema,
    endDate: z.string().datetime().optional(),
  }).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  // Legacy fields (optional)
  status: goalStatusSchema.optional(),
  category: goalCategorySchema.optional(),
  progress: z.number().min(0).max(100).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
});

export const createGoalSchema = goalSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  tags: z.array(z.string()).default([]),
});

export const updateGoalSchema = goalSchema.partial().omit({ id: true, createdAt: true });

export const milestoneSchema = z.object({
  id: z.string().uuid(),
  goalId: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string(),
  dueDate: z.string().datetime(),
  completedDate: z.string().datetime().optional(),
  status: goalStatusSchema,
  progress: z.number().min(0).max(100),
  notes: z.string().optional(),
  order: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createMilestoneSchema = milestoneSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  progress: z.number().min(0).max(100).default(0),
  order: z.number().int().min(0).default(0),
});

export const updateMilestoneSchema = milestoneSchema.partial().omit({ id: true, createdAt: true });

export type GoalInput = z.infer<typeof createGoalSchema>;
export type GoalUpdate = z.infer<typeof updateGoalSchema>;
export type MilestoneInput = z.infer<typeof createMilestoneSchema>;
export type MilestoneUpdate = z.infer<typeof updateMilestoneSchema>;
