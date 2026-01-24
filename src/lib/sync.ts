import { ObjectId } from 'mongodb';
import { getDatabase, COLLECTIONS } from './mongodb';

export interface CalendarSyncDoc {
  _id?: ObjectId;
  clerkUserId: string;
  taskId: string;
  googleEventId: string;
  lastSynced: Date;
  syncDirection: 'push' | 'pull' | 'bidirectional';
  lastLocalUpdate: Date;
  lastGoogleUpdate: Date;
}

/**
 * Get all sync mappings for a user
 */
export async function getSyncMappings(clerkUserId: string): Promise<CalendarSyncDoc[]> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  return collection.find({ clerkUserId }).toArray();
}

/**
 * Get sync mapping by task ID
 */
export async function getSyncMappingByTaskId(
  clerkUserId: string, 
  taskId: string
): Promise<CalendarSyncDoc | null> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  return collection.findOne({ clerkUserId, taskId });
}

/**
 * Get sync mapping by Google event ID
 */
export async function getSyncMappingByGoogleEventId(
  clerkUserId: string, 
  googleEventId: string
): Promise<CalendarSyncDoc | null> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  return collection.findOne({ clerkUserId, googleEventId });
}

/**
 * Create a new sync mapping
 */
export async function createSyncMapping(
  mapping: Omit<CalendarSyncDoc, '_id'>
): Promise<CalendarSyncDoc> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  const result = await collection.insertOne(mapping as CalendarSyncDoc);
  
  return {
    ...mapping,
    _id: result.insertedId,
  };
}

/**
 * Update sync mapping timestamps
 */
export async function updateSyncMapping(
  clerkUserId: string,
  taskId: string,
  updates: Partial<Pick<CalendarSyncDoc, 'lastSynced' | 'lastLocalUpdate' | 'lastGoogleUpdate'>>
): Promise<void> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  await collection.updateOne(
    { clerkUserId, taskId },
    { $set: updates }
  );
}

/**
 * Delete sync mapping
 */
export async function deleteSyncMapping(
  clerkUserId: string,
  taskId: string
): Promise<void> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  await collection.deleteOne({ clerkUserId, taskId });
}

/**
 * Delete sync mapping by Google event ID
 */
export async function deleteSyncMappingByGoogleEventId(
  clerkUserId: string,
  googleEventId: string
): Promise<void> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);
  
  await collection.deleteOne({ clerkUserId, googleEventId });
}
