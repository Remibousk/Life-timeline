import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';
import { createSyncMappingsBulk, getSyncMappings, CalendarSyncDoc } from '@/lib/sync';
import { createTasksBulk, deleteTasksBulk, getTasks } from '@/lib/storage';
import { syncPullSchema } from '@/lib/schemas';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';
import { toDateKey, exclusiveToInclusiveEndDate } from '@/lib/dates';
import { Task } from '@/types/goals';
import type { SyncPullItemResult, SyncPullResponse } from '@/types/calendar';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const { timeMin, timeMax, eventIds } = syncPullSchema.parse(parsed.data);

    const calendarClient = await getCalendarClient();
    const [googleEvents, existingMappings, existingTasks] = await Promise.all([
      listEvents(calendarClient, timeMin, timeMax),
      getSyncMappings(userId),
      getTasks(userId),
    ]);

    const syncedGoogleEventIds = new Set(existingMappings.map((m) => m.googleEventId));
    let eventsToPull = googleEvents.filter((event) => !syncedGoogleEventIds.has(event.id));

    if (eventIds && eventIds.length > 0) {
      const eventIdSet = new Set(eventIds);
      eventsToPull = eventsToPull.filter((event) => eventIdSet.has(event.id));
    }

    const results: SyncPullItemResult[] = [];
    const tasksToCreate: Task[] = [];
    const mappingsToCreate: Omit<CalendarSyncDoc, '_id'>[] = [];
    let maxOrder = existingTasks.reduce((max, t) => Math.max(max, t.order), 0);
    const nowIso = new Date().toISOString();

    for (const event of eventsToPull) {
      const isAllDay = Boolean(event.start.date && !event.start.dateTime);
      const startKey = toDateKey(event.start.dateTime || event.start.date);

      if (!startKey) {
        results.push({
          googleEventId: event.id,
          success: false,
          error: 'Event has no valid start date',
        });
        continue;
      }

      const rawEndKey = toDateKey(event.end.dateTime || event.end.date);
      const targetKey = rawEndKey
        ? isAllDay
          ? exclusiveToInclusiveEndDate(startKey, rawEndKey)
          : rawEndKey < startKey
            ? startKey
            : rawEndKey
        : startKey;

      // Preserve ISO dateTime for timed events so round-trip push keeps the original time
      const storedStartDate =
        !isAllDay && event.start.dateTime ? event.start.dateTime : startKey;
      const storedTargetDate =
        !isAllDay && event.end.dateTime
          ? event.end.dateTime
          : !isAllDay && event.start.dateTime
            ? event.start.dateTime
            : targetKey;

      const taskId = uuidv4();
      const newTask: Task = {
        id: taskId,
        title: (event.summary || 'Untitled').slice(0, 200),
        description: (event.description || '').slice(0, 50_000),
        startDate: storedStartDate,
        targetDate: storedTargetDate,
        completed: false,
        dependencies: [],
        tags: ['imported-from-google'],
        googleCalendarSync: true,
        order: ++maxOrder,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      tasksToCreate.push(newTask);
      mappingsToCreate.push({
        clerkUserId: userId,
        taskId,
        googleEventId: event.id,
        lastSynced: new Date(),
        syncDirection: 'pull',
        lastLocalUpdate: new Date(nowIso),
        lastGoogleUpdate: new Date(event.updated),
      });

      results.push({
        googleEventId: event.id,
        success: true,
        taskId,
      });
    }

    if (tasksToCreate.length > 0) {
      await createTasksBulk(userId, tasksToCreate);
      try {
        await createSyncMappingsBulk(mappingsToCreate);
      } catch (mappingErr) {
        // Roll back newly created tasks so retrying pull won't create duplicates
        await deleteTasksBulk(
          userId,
          tasksToCreate.map((t) => t.id)
        ).catch((rollbackErr) => {
          console.error('Failed to roll back pulled tasks after mapping insert error:', rollbackErr);
        });
        throw mappingErr;
      }
    }

    const newTasksCount = tasksToCreate.length;
    const failureCount = results.filter((r) => !r.success).length;
    const skippedCount = googleEvents.length - eventsToPull.length;

    const responseBody: SyncPullResponse = {
      message: `Imported ${newTasksCount} event${newTasksCount === 1 ? '' : 's'} from Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}${skippedCount > 0 ? `, ${skippedCount} already synced` : ''}`,
      results,
      totalEvents: googleEvents.length,
      newTasksCount,
      skippedCount,
    };

    return NextResponse.json(responseBody);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Not authenticated')) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
      }
      if (error.message.includes('No Google access token')) {
        return NextResponse.json(
          { error: 'Google account not connected' },
          { status: 403 }
        );
      }
    }

    return handleApiError(error, 'Failed to import events from Google Calendar');
  }
}
