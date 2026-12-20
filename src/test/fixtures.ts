import { addDays, format, subDays } from 'date-fns';
import type { Section, Task } from '@/types/goals';
import type { CalendarEvent } from '@/types/calendar';

function key(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function isoAt(date: Date, hour: number, minute = 0): string {
  const copy = new Date(date);
  copy.setHours(hour, minute, 0, 0);
  return copy.toISOString();
}

export interface SampleWorkspaceData {
  sections: Section[];
  tasks: Task[];
  googleEvents: CalendarEvent[];
}

/**
 * Generates realistic tasks, milestones, dependencies, completed items,
 * sections, and sample Google Calendar events anchored around `anchorDate`.
 */
export function createSampleWorkspaceData(anchorDate: Date = new Date()): SampleWorkspaceData {
  const nowIso = anchorDate.toISOString();

  const sections: Section[] = [
    {
      id: 'sec-career',
      title: 'Career & Craft',
      order: 0,
      collapsed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sec-health',
      title: 'Health & Training',
      order: 1,
      collapsed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sec-travel',
      title: 'Travel & Sabbatical',
      order: 2,
      collapsed: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task-launch',
      title: 'Launch Remos Design System',
      description: 'Migrate every view onto **@remos/ui** tokens and publish documentation.',
      startDate: key(subDays(anchorDate, 12)),
      targetDate: key(addDays(anchorDate, 24)),
      completed: false,
      completedAt: null,
      parentId: null,
      sectionId: 'sec-career',
      dependencies: [],
      color: '#A55FFF',
      tags: ['design', 'frontend'],
      order: 0,
      googleCalendarSync: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ms-tokens',
      title: 'Audit OKLCH token contrast',
      description: 'Verify WCAG AA contrast across light and dark presets.',
      startDate: null,
      targetDate: key(subDays(anchorDate, 4)),
      completed: true,
      completedAt: isoAt(subDays(anchorDate, 4), 15, 30),
      parentId: 'task-launch',
      sectionId: null,
      dependencies: [],
      tags: ['design'],
      order: 0,
      createdAt: nowIso,
      updatedAt: isoAt(subDays(anchorDate, 4), 15, 30),
    },
    {
      id: 'ms-storybook',
      title: 'Publish Storybook & component tests',
      description: 'Cover all views and overlays with interactive stories and tests.',
      startDate: null,
      targetDate: key(addDays(anchorDate, 5)),
      completed: false,
      completedAt: null,
      parentId: 'task-launch',
      sectionId: null,
      dependencies: [],
      tags: ['frontend', 'testing'],
      order: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ms-release-notes',
      title: 'Draft v1.0 release notes',
      description: 'Summarize migration highlights and screenshots.',
      startDate: null,
      targetDate: key(subDays(anchorDate, 2)),
      completed: false,
      completedAt: null,
      parentId: 'task-launch',
      sectionId: null,
      dependencies: [],
      tags: ['docs'],
      order: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-docs',
      title: 'Publish Public Component Docs',
      description: 'Interactive examples and keyboard accessibility checklists.',
      startDate: key(addDays(anchorDate, 25)),
      targetDate: key(addDays(anchorDate, 55)),
      completed: false,
      completedAt: null,
      parentId: null,
      sectionId: 'sec-career',
      dependencies: ['task-launch'],
      color: '#5258FF',
      tags: ['docs', 'frontend'],
      order: 1,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-marathon',
      title: 'Half Marathon Training Block',
      description: '12-week aerobic base and tempo progression.',
      startDate: key(subDays(anchorDate, 20)),
      targetDate: key(addDays(anchorDate, 40)),
      completed: false,
      completedAt: null,
      parentId: null,
      sectionId: 'sec-health',
      dependencies: [],
      color: '#4A8336',
      tags: ['fitness', 'running'],
      order: 0,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-reading',
      title: 'Weekly Technical Reading Habit',
      description: 'Ongoing weekly architecture papers and design systems essays.',
      startDate: key(subDays(anchorDate, 30)),
      targetDate: null,
      completed: false,
      completedAt: null,
      parentId: null,
      sectionId: null,
      dependencies: [],
      color: '#3C787E',
      tags: ['learning'],
      order: 0,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-kyoto',
      title: 'Autumn Kyoto Trip',
      description: 'Book ryokan, rail pass, and restaurant shortlist.',
      startDate: key(addDays(anchorDate, 60)),
      targetDate: key(addDays(anchorDate, 74)),
      completed: false,
      completedAt: null,
      parentId: null,
      sectionId: 'sec-travel',
      dependencies: [],
      color: '#E05E17',
      tags: ['travel'],
      order: 0,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-completed-audit',
      title: 'Complete Cross-Repo Accessibility Audit',
      description: 'Documented keyboard focus and dark-mode contrast findings.',
      startDate: key(subDays(anchorDate, 45)),
      targetDate: key(subDays(anchorDate, 10)),
      completed: true,
      completedAt: isoAt(subDays(anchorDate, 10), 17, 15),
      parentId: null,
      sectionId: 'sec-career',
      dependencies: [],
      color: '#D19C00',
      tags: ['design', 'a11y'],
      order: 2,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: isoAt(subDays(anchorDate, 10), 17, 15),
    },
    {
      id: 'task-completed-dental',
      title: 'Annual Health Checkup',
      description: 'Routine physical and blood panel completed.',
      startDate: key(subDays(anchorDate, 4)),
      targetDate: key(subDays(anchorDate, 4)),
      completed: true,
      completedAt: isoAt(subDays(anchorDate, 4), 10, 45),
      parentId: null,
      sectionId: 'sec-health',
      dependencies: [],
      color: '#4A8336',
      tags: ['fitness'],
      order: 1,
      googleCalendarSync: false,
      createdAt: nowIso,
      updatedAt: isoAt(subDays(anchorDate, 4), 10, 45),
    },
  ];

  const googleEvents: CalendarEvent[] = [
    {
      id: 'gcal-design-review',
      summary: 'Design Systems Critique',
      description: 'Review LifeTimeline Storybook coverage and theme presets.',
      start: { dateTime: isoAt(anchorDate, 10, 0) },
      end: { dateTime: isoAt(anchorDate, 11, 0) },
      htmlLink: 'https://calendar.google.com/event?eid=sample1',
      created: nowIso,
      updated: nowIso,
    },
    {
      id: 'gcal-team-lunch',
      summary: 'Team Offsite Lunch',
      description: 'Celebrate Phase 5 milestone.',
      start: { dateTime: isoAt(addDays(anchorDate, 2), 12, 30) },
      end: { dateTime: isoAt(addDays(anchorDate, 2), 13, 30) },
      htmlLink: 'https://calendar.google.com/event?eid=sample2',
      created: nowIso,
      updated: nowIso,
    },
  ];

  return { sections, tasks, googleEvents };
}
