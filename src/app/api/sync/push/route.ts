import { NextRequest, NextResponse } from 'next/server';
import {
  getCalendarClient,
  createEvent,
  updateEvent,
  deleteEvent,
  isGoogleNotFoundError,
} from '@/lib/google-calendar';
import {
  getSyncMappingsByTaskIds,
  createSyncMapping,
  updateSyncMapping,
  deleteSyncMapping,
} from '@/lib/sync';
import { getTasks } from '@/lib/storage';
import { syncPushSchema } from '@/lib/schemas';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';
import { toDateKey, inclusiveToExclusiveEndDate, hasTimeComponent } from '@/lib/dates';
import type { SyncPushItemResult, SyncPushResponse } from '@/types/calendar';

const PUSH_CONCURRENCY = 5;

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runNext() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runNext());
  await Promise.all(workers);
  return results;
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const { taskIds } = syncPushSchema.parse(parsed.data);
    const uniqueTaskIds = Array.from(new Set(taskIds));

    const [calendarClient, allTasks, existingMappings] = await Promise.all([
      getCalendarClient(),
      getTasks(userId),
      getSyncMappingsByTaskIds(userId, uniqueTaskIds),
    ]);

    const taskMap = new Map(allTasks.map((t) => [t.id, t]));
    const mappingMap = new Map(existingMappings.map((m) => [m.taskId, m]));

    const results = await runWithConcurrency<string, SyncPushItemResult>(
      uniqueTaskIds,
      PUSH_CONCURRENCY,
      async (taskId) => {
        try {
          const task = taskMap.get(taskId);
          if (!task) {
            return { taskId, success: false, status: 'failed', error: 'Task not found' };
          }

          const existingMapping = mappingMap.get(taskId);

          if (task.completed) {
            if (existingMapping) {
              try {
                await deleteEvent(calendarClient, existingMapping.googleEventId);
                await deleteSyncMapping(userId, taskId);
                return {
                  taskId,
                  success: true,
                  status: 'removed',
                  googleEventId: existingMapping.googleEventId,
                  note: 'Removed from calendar (completed)',
                };
              } catch (deleteError) {
                if (!isGoogleNotFoundError(deleteError)) {
                  console.error(`Failed to delete completed event ${taskId}:`, deleteError);
                }
                await deleteSyncMapping(userId, taskId);
                return {
                  taskId,
                  success: true,
                  status: 'removed',
                  note: 'Mapping removed (event already deleted on Google Calendar)',
                };
              }
            }
            return {
              taskId,
              success: true,
              status: 'skipped',
              note: 'Completed task not synced to calendar',
            };
          }

          const startKey = toDateKey(task.startDate) ?? toDateKey(task.targetDate);
          const endKey = toDateKey(task.targetDate) ?? startKey;

          if (!startKey || !endKey) {
            return { taskId, success: false, status: 'failed', error: 'Task has no dates' };
          }

          const isTimedTask =
            hasTimeComponent(task.startDate) &&
            (!task.targetDate || hasTimeComponent(task.targetDate));

          const safeEndKey = endKey < startKey ? startKey : endKey;
          const eventData = isTimedTask
            ? {
                summary: task.title,
                description: task.description || undefined,
                start: { dateTime: task.startDate! },
                end: { dateTime: task.targetDate || task.startDate! },
              }
            : {
                summary: task.title,
                description: task.description || undefined,
                start: { date: startKey },
                // Google Calendar all-day end.date is exclusive
                end: { date: inclusiveToExclusiveEndDate(safeEndKey) },
              };

          if (existingMapping) {
            try {
              const updatedEvent = await updateEvent(
                calendarClient,
                existingMapping.googleEventId,
                eventData
              );

              await updateSyncMapping(userId, taskId, {
                lastSynced: new Date(),
                lastLocalUpdate: new Date(task.updatedAt),
                lastGoogleUpdate: new Date(updatedEvent.updated),
              });

              return {
                taskId,
                success: true,
                status: 'updated',
                googleEventId: updatedEvent.id,
              };
            } catch (updateError) {
              // Event was deleted externally on Google Calendar: recreate it and update mapping
              if (isGoogleNotFoundError(updateError)) {
                const recreatedEvent = await createEvent(calendarClient, eventData);
                await updateSyncMapping(userId, taskId, {
                  googleEventId: recreatedEvent.id,
                  lastSynced: new Date(),
                  lastLocalUpdate: new Date(task.updatedAt),
                  lastGoogleUpdate: new Date(recreatedEvent.updated),
                });
                return {
                  taskId,
                  success: true,
                  status: 'created',
                  googleEventId: recreatedEvent.id,
                  note: 'Recreated event on Google Calendar',
                };
              }
              throw updateError;
            }
          }

          const newEvent = await createEvent(calendarClient, eventData);

          await createSyncMapping({
            clerkUserId: userId,
            taskId,
            googleEventId: newEvent.id,
            lastSynced: new Date(),
            syncDirection: 'push',
            lastLocalUpdate: new Date(task.updatedAt),
            lastGoogleUpdate: new Date(newEvent.updated),
          });

          return {
            taskId,
            success: true,
            status: 'created',
            googleEventId: newEvent.id,
          };
        } catch (error) {
          console.error(`Failed to push task ${taskId}:`, error);
          return {
            taskId,
            success: false,
            status: 'failed',
            error: error instanceof Error ? error.message : 'Unknown error',
          };
        }
      }
    );

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    const responseBody: SyncPushResponse = {
      message: `Synced ${successCount} task${successCount === 1 ? '' : 's'} with Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}`,
      results,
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

    return handleApiError(error, 'Failed to sync tasks to Google Calendar');
  }
}
