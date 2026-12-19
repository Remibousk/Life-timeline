import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';
import { createSyncMapping, getSyncMappings } from '@/lib/sync';
import { createTask, getTasks } from '@/lib/storage';
import { syncPullSchema } from '@/lib/schemas';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';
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
    const googleEvents = await listEvents(calendarClient, timeMin, timeMax);

    const existingMappings = await getSyncMappings(userId);
    const syncedGoogleEventIds = new Set(existingMappings.map((m) => m.googleEventId));

    let eventsToPull = googleEvents.filter((event) => !syncedGoogleEventIds.has(event.id));

    if (eventIds && eventIds.length > 0) {
      const eventIdSet = new Set(eventIds);
      eventsToPull = eventsToPull.filter((event) => eventIdSet.has(event.id));
    }

    const results: { googleEventId: string; success: boolean; taskId?: string; error?: string }[] = [];
    const existingTasks = await getTasks();
    let maxOrder = existingTasks.reduce((max, t) => Math.max(max, t.order), 0);

    for (const event of eventsToPull) {
      try {
        const startDate = event.start.dateTime || event.start.date;
        const endDate = event.end.dateTime || event.end.date;

        if (!startDate) {
          results.push({
            googleEventId: event.id,
            success: false,
            error: 'Event has no start date',
          });
          continue;
        }

        const newTask = await createTask({
          id: uuidv4(),
          title: (event.summary || 'Untitled').slice(0, 200),
          description: (event.description || '').slice(0, 50_000),
          startDate,
          targetDate: endDate || startDate,
          completed: false,
          dependencies: [],
          tags: ['imported-from-google'],
          order: ++maxOrder,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        await createSyncMapping({
          clerkUserId: userId,
          taskId: newTask.id,
          googleEventId: event.id,
          lastSynced: new Date(),
          syncDirection: 'pull',
          lastLocalUpdate: new Date(newTask.updatedAt),
          lastGoogleUpdate: new Date(event.updated),
        });

        results.push({
          googleEventId: event.id,
          success: true,
          taskId: newTask.id,
        });
      } catch (error) {
        console.error(`Failed to pull event ${event.id}:`, error);
        results.push({
          googleEventId: event.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;
    const skippedCount = googleEvents.length - eventsToPull.length;

    return NextResponse.json({
      message: `Imported ${successCount} events from Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}${skippedCount > 0 ? `, ${skippedCount} already synced` : ''}`,
      results,
      totalEvents: googleEvents.length,
      skipped: skippedCount,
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

    return handleApiError(error, 'Failed to import events from Google Calendar');
  }
}
