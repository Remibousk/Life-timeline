import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';
import { calendarEventsQuerySchema } from '@/lib/schemas';
import { requireAuth, handleApiError } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const searchParams = request.nextUrl.searchParams;
    const { timeMin, timeMax } = calendarEventsQuerySchema.parse({
      timeMin: searchParams.get('timeMin'),
      timeMax: searchParams.get('timeMax'),
    });

    const calendarClient = await getCalendarClient();
    const events = await listEvents(calendarClient, timeMin, timeMax);

    return NextResponse.json({ events });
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
