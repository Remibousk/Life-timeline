import { z } from 'zod';

const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Accepts either a calendar date string ("YYYY-MM-DD") or a valid ISO-8601 datetime string.
 */
export const dateStringSchema = z
  .string()
  .refine(
    (val) => {
      if (ISO_DATE_ONLY_REGEX.test(val)) {
        const [y, m, d] = val.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return (
          dt.getUTCFullYear() === y &&
          dt.getUTCMonth() === m - 1 &&
          dt.getUTCDate() === d
        );
      }
      // ISO datetime validation
      return !Number.isNaN(Date.parse(val)) && val.includes('T');
    },
    { message: 'Invalid date or ISO datetime string' }
  );

const dateRangeRefinement = (data: {
  startDate?: string | null;
  targetDate?: string | null;
}) => {
  if (!data.startDate || !data.targetDate) return true;
  const startKey = data.startDate.slice(0, 10);
  const targetKey = data.targetDate.slice(0, 10);
  return targetKey >= startKey;
};

export const taskSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(50_000),
  startDate: dateStringSchema.nullable().optional(),
  targetDate: dateStringSchema.nullable().optional(),
  completed: z.boolean(),
  completedAt: z.string().datetime().nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  sectionId: z.string().uuid().nullable().optional(),
  dependencies: z.array(z.string().uuid()).max(100),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  tags: z.array(z.string().trim().min(1).max(64)).max(50),
  notes: z.string().max(50_000).optional(),
  order: z.number().int().min(0),
  googleCalendarSync: z.boolean().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createTaskSchema = taskSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .extend({
    description: z.string().max(50_000).default(''),
    tags: z.array(z.string().trim().min(1).max(64)).max(50).default([]),
    dependencies: z.array(z.string().uuid()).max(100).default([]),
    completed: z.boolean().default(false),
    order: z.number().int().min(0).default(0),
  })
  .refine(dateRangeRefinement, {
    message: 'targetDate must be on or after startDate',
    path: ['targetDate'],
  });

export const updateTaskSchema = taskSchema
  .partial()
  .omit({ id: true, createdAt: true, updatedAt: true })
  .refine(dateRangeRefinement, {
    message: 'targetDate must be on or after startDate',
    path: ['targetDate'],
  });

export const sectionSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(100),
  order: z.number().int().min(0),
  collapsed: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const createSectionSchema = sectionSchema
  .omit({ id: true, createdAt: true, updatedAt: true })
  .extend({
    order: z.number().int().min(0).default(0),
    collapsed: z.boolean().default(false),
  });

export const updateSectionSchema = sectionSchema
  .partial()
  .omit({ id: true, createdAt: true, updatedAt: true });

// ============ Calendar & Sync Schemas ============

const calendarDateFieldSchema = z
  .object({
    dateTime: z.string().datetime({ offset: true }).optional(),
    date: z.string().regex(ISO_DATE_ONLY_REGEX, 'Expected YYYY-MM-DD').optional(),
    timeZone: z.string().min(1).max(100).optional(),
  })
  .strict();

export const calendarEventsQuerySchema = z
  .object({
    timeMin: z.string().datetime({ offset: true }),
    timeMax: z.string().datetime({ offset: true }),
  })
  .refine((data) => Date.parse(data.timeMax) >= Date.parse(data.timeMin), {
    message: 'timeMax must be on or after timeMin',
    path: ['timeMax'],
  });

export const updateCalendarEventSchema = z
  .object({
    summary: z.string().trim().min(1).max(500).optional(),
    description: z.string().max(50_000).optional(),
    start: calendarDateFieldSchema.optional(),
    end: calendarDateFieldSchema.optional(),
    colorId: z.string().regex(/^\d{1,2}$/).optional(),
  })
  .strict();

export const syncPullSchema = z
  .object({
    timeMin: z.string().datetime({ offset: true }),
    timeMax: z.string().datetime({ offset: true }),
    eventIds: z.array(z.string().min(1).max(256)).max(250).optional(),
  })
  .refine((data) => Date.parse(data.timeMax) >= Date.parse(data.timeMin), {
    message: 'timeMax must be on or after timeMin',
    path: ['timeMax'],
  });

export const syncPushSchema = z.object({
  taskIds: z.array(z.string().uuid()).min(1).max(50),
});

export type TaskInput = z.input<typeof createTaskSchema>;
export type TaskUpdate = z.infer<typeof updateTaskSchema>;
export type SectionInput = z.input<typeof createSectionSchema>;
export type SectionUpdate = z.infer<typeof updateSectionSchema>;
