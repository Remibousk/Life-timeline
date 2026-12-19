import { google, calendar_v3 } from 'googleapis';
import { auth, clerkClient } from '@clerk/nextjs/server';
import type { CalendarEvent, CalendarEventInput } from '@/types/calendar';

export type { CalendarEvent, CalendarEventInput };

const MAX_EVENT_PAGES = 10;

function mapGoogleEvent(event: calendar_v3.Schema$Event): CalendarEvent {
  return {
    id: event.id || '',
    summary: event.summary || 'Untitled',
    description: event.description || undefined,
    start: {
      dateTime: event.start?.dateTime || undefined,
      date: event.start?.date || undefined,
      timeZone: event.start?.timeZone || undefined,
    },
    end: {
      dateTime: event.end?.dateTime || undefined,
      date: event.end?.date || undefined,
      timeZone: event.end?.timeZone || undefined,
    },
    created: event.created || new Date().toISOString(),
    updated: event.updated || new Date().toISOString(),
    colorId: event.colorId || undefined,
    htmlLink: event.htmlLink || undefined,
  };
}

export function isGoogleNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: number; status?: number; response?: { status?: number } };
  const status = err.code ?? err.status ?? err.response?.status;
  return status === 404 || status === 410;
}

/**
 * Get Google Calendar client using Clerk's stored OAuth token
 */
export async function getCalendarClient(): Promise<calendar_v3.Calendar> {
  const { userId } = await auth();
  if (!userId) {
    throw new Error('Not authenticated');
  }

  const client = await clerkClient();
  const tokens = await client.users.getUserOauthAccessToken(userId, 'google');
  const accessToken = tokens.data[0]?.token;

  if (!accessToken) {
    throw new Error('No Google access token found. Please connect your Google account.');
  }

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

/**
 * List events from primary calendar within a date range (with pagination)
 */
export async function listEvents(
  calendarClient: calendar_v3.Calendar,
  timeMin: string,
  timeMax: string
): Promise<CalendarEvent[]> {
  const allEvents: CalendarEvent[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_EVENT_PAGES; page++) {
    const response = await calendarClient.events.list({
      calendarId: 'primary',
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 250,
      pageToken,
    });

    const items = response.data.items || [];
    for (const item of items) {
      if (item.id) {
        allEvents.push(mapGoogleEvent(item));
      }
    }

    pageToken = response.data.nextPageToken || undefined;
    if (!pageToken) break;
  }

  return allEvents;
}

/**
 * Get a single event by ID (returns null only for 404/410; rethrows auth/server errors)
 */
export async function getEvent(
  calendarClient: calendar_v3.Calendar,
  eventId: string
): Promise<CalendarEvent | null> {
  try {
    const response = await calendarClient.events.get({
      calendarId: 'primary',
      eventId,
    });
    return mapGoogleEvent(response.data);
  } catch (error) {
    if (isGoogleNotFoundError(error)) {
      return null;
    }
    throw error;
  }
}

/**
 * Create a new event in the primary calendar
 */
export async function createEvent(
  calendarClient: calendar_v3.Calendar,
  event: CalendarEventInput
): Promise<CalendarEvent> {
  const response = await calendarClient.events.insert({
    calendarId: 'primary',
    requestBody: event,
  });
  return mapGoogleEvent(response.data);
}

/**
 * Update an existing event
 */
export async function updateEvent(
  calendarClient: calendar_v3.Calendar,
  eventId: string,
  event: Partial<CalendarEventInput>
): Promise<CalendarEvent> {
  const response = await calendarClient.events.patch({
    calendarId: 'primary',
    eventId,
    requestBody: event,
  });
  return mapGoogleEvent(response.data);
}

/**
 * Delete an event from the primary calendar
 */
export async function deleteEvent(
  calendarClient: calendar_v3.Calendar,
  eventId: string
): Promise<void> {
  await calendarClient.events.delete({
    calendarId: 'primary',
    eventId,
  });
}
