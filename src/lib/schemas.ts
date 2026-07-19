import { z } from 'zod';

export const taskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  description: z.string(),
  startDate: z.string().datetime().nullable().optional(),
  targetDate: z.string().datetime().nullable().optional(),
  completed: z.boolean(),
  completedAt: z.string().datetime().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  sectionId: z.string().uuid().nullable().optional(),
  dependencies: z.array(z.string().uuid()),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  tags: z.array(z.string()),
  notes: z.string().optional(),
  order: z.number().int().min(0),
  googleCalendarSync: z.boolean().optional(),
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

export type TaskInput = z.infer<typeof createTaskSchema>;
export type TaskUpdate = z.infer<typeof updateTaskSchema>;
export type SectionInput = z.infer<typeof createSectionSchema>;
export type SectionUpdate = z.infer<typeof updateSectionSchema>;
