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
 * Get sync mappings for a batch of task IDs
 */
export async function getSyncMappingsByTaskIds(
  clerkUserId: string,
  taskIds: string[]
): Promise<CalendarSyncDoc[]> {
  if (taskIds.length === 0) return [];
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);

  return collection.find({ clerkUserId, taskId: { $in: taskIds } }).toArray();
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
 * Bulk-create sync mappings
 */
export async function createSyncMappingsBulk(
  mappings: Omit<CalendarSyncDoc, '_id'>[]
): Promise<void> {
  if (mappings.length === 0) return;
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);

  await collection.insertMany(mappings as CalendarSyncDoc[], { ordered: false });
}

/**
 * Update sync mapping fields
 */
export async function updateSyncMapping(
  clerkUserId: string,
  taskId: string,
  updates: Partial<
    Pick<CalendarSyncDoc, 'googleEventId' | 'lastSynced' | 'lastLocalUpdate' | 'lastGoogleUpdate'>
  >
): Promise<void> {
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);

  await collection.updateOne({ clerkUserId, taskId }, { $set: updates });
}

/**
 * Delete sync mapping by task ID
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
 * Delete sync mappings for multiple task IDs
 */
export async function deleteSyncMappingsByTaskIds(
  clerkUserId: string,
  taskIds: string[]
): Promise<void> {
  if (taskIds.length === 0) return;
  const db = await getDatabase();
  const collection = db.collection<CalendarSyncDoc>(COLLECTIONS.CALENDAR_SYNC);

  await collection.deleteMany({ clerkUserId, taskId: { $in: taskIds } });
}
