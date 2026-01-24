import { z } from 'zod';

// ============ Task Schemas ============

export const taskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string(),
  startDate: z.string().datetime().nullable().optional(),  // Optional
  targetDate: z.string().datetime().nullable().optional(), // Optional
  completed: z.boolean(),
  completedAt: z.string().datetime().nullable().optional(),
  sectionId: z.string().uuid().nullable().optional(),
  dependencies: z.array(z.string().uuid()),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  tags: z.array(z.string()),
  notes: z.string().optional(),
  order: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createTaskSchema = taskSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  tags: z.array(z.string()).default([]),
  dependencies: z.array(z.string().uuid()).default([]),
  completed: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
});

export const updateTaskSchema = taskSchema.partial().omit({ id: true, createdAt: true });

// ============ Section Schemas ============

export const sectionSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(100),
  order: z.number().int().min(0),
  collapsed: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSectionSchema = sectionSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  order: z.number().int().min(0).default(0),
  collapsed: z.boolean().default(false),
});

export const updateSectionSchema = sectionSchema.partial().omit({ id: true, createdAt: true });

// ============ Subtask Schemas ============

export const subtaskSchema = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid(),
  title: z.string().min(1).max(200),
  completed: z.boolean(),
  completedAt: z.string().datetime().nullable().optional(),
  order: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSubtaskSchema = subtaskSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  completed: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
});

export const updateSubtaskSchema = subtaskSchema.partial().omit({ id: true, createdAt: true });

// ============ Milestone Schemas ============

export const milestoneSchema = z.object({
  id: z.string().uuid(),
  taskId: z.string().uuid(),  // Renamed from goalId
  title: z.string().min(1).max(200),
  description: z.string(),
  dueDate: z.string().datetime(),
  completedDate: z.string().datetime().nullable().optional(),
  completed: z.boolean(),
  notes: z.string().optional(),
  order: z.number().int().min(0),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createMilestoneSchema = milestoneSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  order: z.number().int().min(0).default(0),
  completed: z.boolean().default(false),
});

export const updateMilestoneSchema = milestoneSchema.partial().omit({ id: true, createdAt: true });

// ============ Type Exports ============

export type TaskInput = z.infer<typeof createTaskSchema>;
export type TaskUpdate = z.infer<typeof updateTaskSchema>;
export type SectionInput = z.infer<typeof createSectionSchema>;
export type SectionUpdate = z.infer<typeof updateSectionSchema>;
export type SubtaskInput = z.infer<typeof createSubtaskSchema>;
export type SubtaskUpdate = z.infer<typeof updateSubtaskSchema>;
export type MilestoneInput = z.infer<typeof createMilestoneSchema>;
export type MilestoneUpdate = z.infer<typeof updateMilestoneSchema>;

// ============ Legacy Schemas (for backward compatibility) ============

export const goalStatusSchema = z.enum(['not-started', 'in-progress', 'completed', 'on-hold', 'cancelled']);
export const goalCategorySchema = z.enum(['education', 'work', 'personal', 'health', 'finance', 'relationships', 'travel', 'other']);

export const goalSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string(),
  startDate: z.string().datetime(),
  targetDate: z.string().datetime(),
  actualEndDate: z.string().datetime().nullable().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  tags: z.array(z.string()),
  notes: z.string().optional(),
  dependencies: z.array(z.string().uuid()).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  status: goalStatusSchema.optional(),
  category: goalCategorySchema.optional(),
  progress: z.number().min(0).max(100).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  googleCalendarSync: z.boolean().optional(),
});

export const createGoalSchema = goalSchema.omit({ id: true, createdAt: true, updatedAt: true }).extend({
  tags: z.array(z.string()).default([]),
});

export const updateGoalSchema = goalSchema.partial().omit({ id: true, createdAt: true });

export type GoalInput = z.infer<typeof createGoalSchema>;
export type GoalUpdate = z.infer<typeof updateGoalSchema>;
