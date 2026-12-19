import { MongoClient, Db } from 'mongodb';

export const COLLECTIONS = {
  TASKS: 'tasks',
  SECTIONS: 'sections',
  CALENDAR_SYNC: 'calendarSync',
} as const;

const globalWithMongo = globalThis as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient> | null;
  _mongoIndexesPromise?: Promise<void> | null;
};

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim().length > 0);
}

async function getClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      'MongoDB URI not configured. Please add MONGODB_URI to your environment variables.'
    );
  }

  if (!globalWithMongo._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
    });
    globalWithMongo._mongoClientPromise = client.connect().catch((err) => {
      // Clear cached promise on failure so future requests can recover
      globalWithMongo._mongoClientPromise = null;
      throw err;
    });
  }

  return globalWithMongo._mongoClientPromise;
}

async function deduplicateCalendarSync(db: Db): Promise<void> {
  const collection = db.collection(COLLECTIONS.CALENDAR_SYNC);
  const duplicates = await collection
    .aggregate<{ _id: { clerkUserId: string; taskId: string }; ids: unknown[] }>([
      { $sort: { lastSynced: -1 } },
      {
        $group: {
          _id: { clerkUserId: '$clerkUserId', taskId: '$taskId' },
          ids: { $push: '$_id' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  for (const dup of duplicates) {
    const staleIds = dup.ids.slice(1);
    if (staleIds.length > 0) {
      await collection.deleteMany({ _id: { $in: staleIds as never[] } });
    }
  }
}

async function ensureIndexes(db: Db): Promise<void> {
  if (!globalWithMongo._mongoIndexesPromise) {
    globalWithMongo._mongoIndexesPromise = (async () => {
      try {
        await deduplicateCalendarSync(db);
      } catch (err) {
        console.warn('[mongodb] Skipping calendarSync deduplication:', err);
      }

      const indexOps = [
        db.collection(COLLECTIONS.TASKS).createIndex({ userId: 1, id: 1 }, { unique: true }),
        db.collection(COLLECTIONS.TASKS).createIndex({ userId: 1, parentId: 1 }),
        db.collection(COLLECTIONS.TASKS).createIndex({ userId: 1, sectionId: 1 }),
        db.collection(COLLECTIONS.SECTIONS).createIndex({ userId: 1, id: 1 }, { unique: true }),
        db
          .collection(COLLECTIONS.CALENDAR_SYNC)
          .createIndex({ clerkUserId: 1, taskId: 1 }, { unique: true }),
        db
          .collection(COLLECTIONS.CALENDAR_SYNC)
          .createIndex({ clerkUserId: 1, googleEventId: 1 }),
      ];

      const settled = await Promise.allSettled(indexOps);
      for (const result of settled) {
        if (result.status === 'rejected') {
          console.error('[mongodb] Non-fatal index creation failure:', result.reason);
        }
      }
    })();
  }

  await globalWithMongo._mongoIndexesPromise;
}

export async function getDatabase(): Promise<Db> {
  const client = await getClient();
  const db = client.db(process.env.MONGODB_DB_NAME || 'life_timeline');
  await ensureIndexes(db);
  return db;
}
