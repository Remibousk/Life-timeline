import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';
import { 
  getSyncMappingByGoogleEventId, 
  createSyncMapping,
  getSyncMappings 
} from '@/lib/sync';
import { createTask, getTasks } from '@/lib/storage';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { timeMin, timeMax, eventIds } = body as { 
      timeMin: string; 
      timeMax: string;
      eventIds?: string[]; // Optional: specific events to pull
    };

    if (!timeMin || !timeMax) {
      return NextResponse.json(
        { error: 'timeMin and timeMax are required' },
        { status: 400 }
      );
    }

    const calendarClient = await getCalendarClient();
    const googleEvents = await listEvents(calendarClient, timeMin, timeMax);

    // Get existing sync mappings to filter out already-synced events
    const existingMappings = await getSyncMappings(userId);
    const syncedGoogleEventIds = new Set(existingMappings.map(m => m.googleEventId));

    // Filter events to pull
    let eventsToPull = googleEvents.filter(event => !syncedGoogleEventIds.has(event.id));
    
    // If specific eventIds provided, filter to those
    if (eventIds && eventIds.length > 0) {
      eventsToPull = eventsToPull.filter(event => eventIds.includes(event.id));
    }

    const results: { googleEventId: string; success: boolean; taskId?: string; error?: string }[] = [];
    const existingTasks = await getTasks();
    let maxOrder = existingTasks.reduce((max, t) => Math.max(max, t.order), 0);

    for (const event of eventsToPull) {
      try {
        // Determine start and end dates
        const startDate = event.start.dateTime || event.start.date;
        const endDate = event.end.dateTime || event.end.date;

        if (!startDate) {
          results.push({ 
            googleEventId: event.id, 
            success: false, 
            error: 'Event has no start date' 
          });
          continue;
        }

        // Create a new task from the Google event
        const newTask = await createTask({
          id: uuidv4(),
          title: event.summary,
          description: event.description || '',
          startDate: startDate,
          targetDate: endDate || startDate,
          completed: false,
          dependencies: [],
          tags: ['imported-from-google'],
          order: ++maxOrder,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        // Create sync mapping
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
          taskId: newTask.id 
        });
      } catch (error) {
        console.error(`Failed to pull event ${event.id}:`, error);
        results.push({ 
          googleEventId: event.id, 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;
    const skippedCount = googleEvents.length - eventsToPull.length;

    return NextResponse.json({
      message: `Imported ${successCount} events from Google Calendar${failureCount > 0 ? `, ${failureCount} failed` : ''}${skippedCount > 0 ? `, ${skippedCount} already synced` : ''}`,
      results,
      totalEvents: googleEvents.length,
      skipped: skippedCount,
    });
  } catch (error) {
    console.error('Pull sync error:', error);
    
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
      { error: 'Failed to import events from Google Calendar' },
      { status: 500 }
    );
  }
}
