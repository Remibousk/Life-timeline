import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, createEvent, updateEvent, deleteEvent } from '@/lib/google-calendar';
import {
  getSyncMappingByTaskId,
  createSyncMapping,
  updateSyncMapping,
  deleteSyncMapping,
} from '@/lib/sync';
import { getTaskById } from '@/lib/storage';
import { syncPushSchema } from '@/lib/schemas';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const { taskIds } = syncPushSchema.parse(parsed.data);

    const calendarClient = await getCalendarClient();
    const results: { taskId: string; success: boolean; googleEventId?: string; error?: string }[] = [];

    for (const taskId of taskIds) {
      try {
        const task = await getTaskById(taskId);

        if (!task) {
          results.push({ taskId, success: false, error: 'Task not found' });
          continue;
        }

        const existingMapping = await getSyncMappingByTaskId(userId, taskId);

        if (task.completed) {
          if (existingMapping) {
            try {
              await deleteEvent(calendarClient, existingMapping.googleEventId);
              await deleteSyncMapping(userId, taskId);
              results.push({
                taskId,
                success: true,
                googleEventId: existingMapping.googleEventId,
              });
            } catch (deleteError) {
              console.error(`Failed to delete completed event ${taskId}:`, deleteError);
              await deleteSyncMapping(userId, taskId);
              results.push({
                taskId,
                success: true,
              });
            }
          } else {
            results.push({
              taskId,
              success: true,
            });
          }
          continue;
        }

        if (!task.startDate && !task.targetDate) {
          results.push({ taskId, success: false, error: 'Task has no dates' });
          continue;
        }

        const eventData = {
          summary: task.title,
          description: task.description || undefined,
          start: task.startDate
            ? { date: task.startDate.split('T')[0] }
            : { date: task.targetDate!.split('T')[0] },
          end: task.targetDate
            ? { date: task.targetDate.split('T')[0] }
            : { date: task.startDate!.split('T')[0] },
        };

        if (existingMapping) {
          const updatedEvent = await updateEvent(
            calendarClient,
            existingMapping.googleEventId,
            eventData
          );

          await updateSyncMapping(userId, taskId, {
            lastSynced: new Date(),
            lastLocalUpdate: new Date(task.updatedAt),
          });

          results.push({
            taskId,
            success: true,
            googleEventId: updatedEvent.id,
          });
        } else {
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

          results.push({
            taskId,
            success: true,
            googleEventId: newEvent.id,
          });
        }
      } catch (error) {
        console.error(`Failed to push task ${taskId}:`, error);
        results.push({
          taskId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    return NextResponse.json({
      message: `Pushed ${successCount} tasks to Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}`,
      results,
    });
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
