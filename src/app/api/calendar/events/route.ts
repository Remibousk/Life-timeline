import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';
import { calendarEventsQuerySchema } from '@/lib/schemas';
import { requireAuth, handleApiError } from '@/lib/api-auth';
import { isMongoConfigured } from '@/lib/mongodb';
import { getSyncMappings } from '@/lib/sync';

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;
    const { userId } = authResult;

    const searchParams = request.nextUrl.searchParams;
    const { timeMin, timeMax } = calendarEventsQuerySchema.parse({
      timeMin: searchParams.get('timeMin'),
      timeMax: searchParams.get('timeMax'),
    });

    const calendarClient = await getCalendarClient();

    const [events, mappings] = await Promise.all([
      listEvents(calendarClient, timeMin, timeMax),
      isMongoConfigured()
        ? getSyncMappings(userId).catch((err) => {
            console.warn('Failed to load sync mappings for calendar view:', err);
            return [];
          })
        : Promise.resolve([]),
    ]);

    const syncedPairs = mappings.map((m) => ({
      taskId: m.taskId,
      googleEventId: m.googleEventId,
    }));
    const syncedTaskIds = mappings.map((m) => m.taskId);
    const syncedGoogleEventIds = mappings.map((m) => m.googleEventId);

    return NextResponse.json({ events, syncedPairs, syncedTaskIds, syncedGoogleEventIds });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('Not authenticated')) {
        return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
      }
      if (error.message.includes('No Google access token')) {
        return NextResponse.json(
          { error: 'Google account not connected. Please sign in with Google.' },
          { status: 403 }
        );
      }
    }

    return handleApiError(error, 'Failed to fetch calendar events');
  }
}
