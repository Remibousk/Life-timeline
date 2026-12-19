import { NextRequest, NextResponse } from 'next/server';
import {
  getCalendarClient,
  getEvent,
  updateEvent,
  deleteEvent,
} from '@/lib/google-calendar';
import { updateCalendarEventSchema } from '@/lib/schemas';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';

function handleGoogleAuthError(error: unknown): NextResponse | null {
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
  return null;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const calendarClient = await getCalendarClient();
    const event = await getEvent(calendarClient, id);

    if (!event) {
      return NextResponse.json({ error: 'Event not found' }, { status: 404 });
    }

    return NextResponse.json({ event });
  } catch (error) {
    const authResponse = handleGoogleAuthError(error);
    if (authResponse) return authResponse;
    return handleApiError(error, 'Failed to fetch calendar event');
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const validated = updateCalendarEventSchema.parse(parsed.data);

    const calendarClient = await getCalendarClient();
    const updatedEvent = await updateEvent(calendarClient, id, validated);

    return NextResponse.json({ event: updatedEvent });
  } catch (error) {
    const authResponse = handleGoogleAuthError(error);
    if (authResponse) return authResponse;
    return handleApiError(error, 'Failed to update calendar event');
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const calendarClient = await getCalendarClient();
    await deleteEvent(calendarClient, id);

    return NextResponse.json({ success: true });
  } catch (error) {
    const authResponse = handleGoogleAuthError(error);
    if (authResponse) return authResponse;
    return handleApiError(error, 'Failed to delete calendar event');
  }
}
