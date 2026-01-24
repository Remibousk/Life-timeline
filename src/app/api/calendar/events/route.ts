import { NextRequest, NextResponse } from 'next/server';
import { getCalendarClient, listEvents } from '@/lib/google-calendar';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const timeMin = searchParams.get('timeMin');
    const timeMax = searchParams.get('timeMax');

    if (!timeMin || !timeMax) {
      return NextResponse.json(
        { error: 'timeMin and timeMax query parameters are required' },
        { status: 400 }
      );
    }

    const calendarClient = await getCalendarClient();
    const events = await listEvents(calendarClient, timeMin, timeMax);

    return NextResponse.json({ events });
  } catch (error) {
    console.error('Failed to fetch calendar events:', error);
    
    if (error instanceof Error) {
      if (error.message.includes('Not authenticated')) {
        return NextResponse.json(
          { error: 'Not authenticated' },
          { status: 401 }
        );
      }
      if (error.message.includes('No Google access token')) {
        return NextResponse.json(
          { error: 'Google account not connected. Please sign in with Google.' },
          { status: 403 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Failed to fetch calendar events' },
      { status: 500 }
    );
  }
}
