import { google, calendar_v3 } from 'googleapis';
import { auth, clerkClient } from '@clerk/nextjs/server';

export interface CalendarEventInput {
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  colorId?: string;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  created: string;
  updated: string;
  colorId?: string;
  htmlLink?: string;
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
  const tokens = await client.users.getUserOauthAccessToken(userId, 'oauth_google');
  const accessToken = tokens.data[0]?.token;
  
  if (!accessToken) {
    throw new Error('No Google access token found. Please connect your Google account.');
  }

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({ access_token: accessToken });

  return google.calendar({ version: 'v3', auth: oauth2Client });
}

/**
 * List events from primary calendar within a date range
 */
export async function listEvents(
  calendarClient: calendar_v3.Calendar,
  timeMin: string,
  timeMax: string
): Promise<CalendarEvent[]> {
  const response = await calendarClient.events.list({
    calendarId: 'primary',
    timeMin,
    timeMax,
    singleEvents: true,
    orderBy: 'startTime',
    maxResults: 250,
  });

  return (response.data.items || []).map(event => ({
    id: event.id!,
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
  }));
}

/**
 * Get a single event by ID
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

    const event = response.data;
    return {
      id: event.id!,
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
  } catch {
    return null;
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

  const created = response.data;
  return {
    id: created.id!,
    summary: created.summary || 'Untitled',
    description: created.description || undefined,
    start: {
      dateTime: created.start?.dateTime || undefined,
      date: created.start?.date || undefined,
      timeZone: created.start?.timeZone || undefined,
    },
    end: {
      dateTime: created.end?.dateTime || undefined,
      date: created.end?.date || undefined,
      timeZone: created.end?.timeZone || undefined,
    },
    created: created.created || new Date().toISOString(),
    updated: created.updated || new Date().toISOString(),
    colorId: created.colorId || undefined,
    htmlLink: created.htmlLink || undefined,
  };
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

  const updated = response.data;
  return {
    id: updated.id!,
    summary: updated.summary || 'Untitled',
    description: updated.description || undefined,
    start: {
      dateTime: updated.start?.dateTime || undefined,
      date: updated.start?.date || undefined,
      timeZone: updated.start?.timeZone || undefined,
    },
    end: {
      dateTime: updated.end?.dateTime || undefined,
      date: updated.end?.date || undefined,
      timeZone: updated.end?.timeZone || undefined,
    },
    created: updated.created || new Date().toISOString(),
    updated: updated.updated || new Date().toISOString(),
    colorId: updated.colorId || undefined,
    htmlLink: updated.htmlLink || undefined,
  };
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
