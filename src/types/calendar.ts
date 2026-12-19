export interface CalendarEventDate {
  dateTime?: string;
  date?: string;
  timeZone?: string;
}

export interface CalendarEventInput {
  summary: string;
  description?: string;
  start: CalendarEventDate;
  end: CalendarEventDate;
  colorId?: string;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: CalendarEventDate;
  end: CalendarEventDate;
  created: string;
  updated: string;
  colorId?: string;
  htmlLink?: string;
}

export interface SyncPushItemResult {
  taskId: string;
  success: boolean;
  status: 'created' | 'updated' | 'removed' | 'skipped' | 'failed';
  googleEventId?: string;
  note?: string;
  error?: string;
}

export interface SyncPushResponse {
  message: string;
  results: SyncPushItemResult[];
}

export interface SyncPullItemResult {
  googleEventId: string;
  success: boolean;
  taskId?: string;
  error?: string;
}

export interface SyncPullResponse {
  message: string;
  results: SyncPullItemResult[];
  totalEvents: number;
  newTasksCount: number;
  skippedCount: number;
}
