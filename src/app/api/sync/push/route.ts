import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCalendarClient, createEvent, updateEvent, deleteEvent } from '@/lib/google-calendar';
import { 
  getSyncMappingByTaskId, 
  createSyncMapping, 
  updateSyncMapping,
  deleteSyncMapping 
} from '@/lib/sync';
import { getTaskById, getGoalById } from '@/lib/storage';

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { taskIds } = body as { taskIds: string[] };

    if (!taskIds || !Array.isArray(taskIds) || taskIds.length === 0) {
      return NextResponse.json(
        { error: 'taskIds array is required' },
        { status: 400 }
      );
    }

    const calendarClient = await getCalendarClient();
    const results: { taskId: string; success: boolean; googleEventId?: string; error?: string }[] = [];

    for (const taskId of taskIds) {
      try {
        // Try to get as task first, then as goal (for backward compatibility)
        let task = await getTaskById(taskId);
        let goal = null;
        let isCompleted = false;
        let startDate: string | null = null;
        let targetDate: string | null = null;
        let title = '';
        let description = '';
        let updatedAt = new Date().toISOString();

        if (task) {
          isCompleted = task.completed;
          startDate = task.startDate || null;
          targetDate = task.targetDate || null;
          title = task.title;
          description = task.description || '';
          updatedAt = task.updatedAt;
        } else {
          goal = await getGoalById(taskId);
          if (goal) {
            isCompleted = goal.status === 'completed';
            startDate = goal.startDate;
            targetDate = goal.targetDate;
            title = goal.title;
            description = goal.description || '';
            updatedAt = goal.updatedAt;
          }
        }

        if (!task && !goal) {
          results.push({ taskId, success: false, error: 'Task not found' });
          continue;
        }

        // Check if already synced
        const existingMapping = await getSyncMappingByTaskId(userId, taskId);

        // If completed, delete from Google Calendar
        if (isCompleted) {
          if (existingMapping) {
            try {
              await deleteEvent(calendarClient, existingMapping.googleEventId);
              await deleteSyncMapping(userId, taskId);
              results.push({ 
                taskId, 
                success: true, 
                googleEventId: existingMapping.googleEventId,
                error: 'Removed from calendar (completed)' 
              });
            } catch (deleteError) {
              console.error(`Failed to delete completed event ${taskId}:`, deleteError);
              // Still remove the mapping even if Google delete fails
              await deleteSyncMapping(userId, taskId);
              results.push({ 
                taskId, 
                success: true, 
                error: 'Mapping removed (event may already be deleted)' 
              });
            }
          } else {
            results.push({ 
              taskId, 
              success: true, 
              error: 'Completed task not synced to calendar' 
            });
          }
          continue;
        }

        if (!startDate && !targetDate) {
          results.push({ taskId, success: false, error: 'Task has no dates' });
          continue;
        }

        const eventData = {
          summary: title,
          description: description || undefined,
          start: startDate 
            ? { date: startDate.split('T')[0] }
            : { date: targetDate!.split('T')[0] },
          end: targetDate 
            ? { date: targetDate.split('T')[0] }
            : { date: startDate!.split('T')[0] },
        };

        if (existingMapping) {
          // Update existing Google event
          const updatedEvent = await updateEvent(
            calendarClient, 
            existingMapping.googleEventId, 
            eventData
          );

          await updateSyncMapping(userId, taskId, {
            lastSynced: new Date(),
            lastLocalUpdate: new Date(updatedAt),
          });

          results.push({ 
            taskId, 
            success: true, 
            googleEventId: updatedEvent.id 
          });
        } else {
          // Create new Google event
          const newEvent = await createEvent(calendarClient, eventData);

          await createSyncMapping({
            clerkUserId: userId,
            taskId,
            googleEventId: newEvent.id,
            lastSynced: new Date(),
            syncDirection: 'push',
            lastLocalUpdate: new Date(updatedAt),
            lastGoogleUpdate: new Date(newEvent.updated),
          });

          results.push({ 
            taskId, 
            success: true, 
            googleEventId: newEvent.id 
          });
        }
      } catch (error) {
        console.error(`Failed to push task ${taskId}:`, error);
        results.push({ 
          taskId, 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    return NextResponse.json({
      message: `Pushed ${successCount} tasks to Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}`,
      results,
    });
  } catch (error) {
    console.error('Push sync error:', error);
    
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

    return NextResponse.json(
      { error: 'Failed to sync tasks to Google Calendar' },
      { status: 500 }
    );
  }
}
