import { promises as fs } from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { getDatabase, COLLECTIONS } from '../src/lib/mongodb';
import type { Task, Section } from '../src/types/goals';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

function parseUserIdArg(): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--user-id' && args[i + 1]) {
      return args[i + 1].trim();
    }
    if (args[i].startsWith('--user-id=')) {
      return args[i].slice('--user-id='.length).trim();
    }
  }
  return process.env.MIGRATE_USER_ID?.trim();
}

async function readLegacyJson<T>(filePath: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
}

async function main() {
  const userId = parseUserIdArg();
  if (!userId) {
    console.error('Usage: npx tsx scripts/migrate-json-to-mongo.ts --user-id <clerkUserId>');
    process.exit(1);
  }

  const dataDir = path.join(process.cwd(), 'data');
  const legacyTasks = await readLegacyJson<Task>(path.join(dataDir, 'tasks.json'));
  const legacySections = await readLegacyJson<Section>(path.join(dataDir, 'sections.json'));

  const db = await getDatabase();
  const tasksCol = db.collection(COLLECTIONS.TASKS);
  const sectionsCol = db.collection(COLLECTIONS.SECTIONS);

  let insertedTasks = 0;
  for (const task of legacyTasks) {
    const res = await tasksCol.updateOne(
      { userId, id: task.id },
      { $setOnInsert: { ...task, userId } },
      { upsert: true }
    );
    if (res.upsertedCount > 0) insertedTasks++;
  }

  let insertedSections = 0;
  for (const section of legacySections) {
    const res = await sectionsCol.updateOne(
      { userId, id: section.id },
      { $setOnInsert: { ...section, userId } },
      { upsert: true }
    );
    if (res.upsertedCount > 0) insertedSections++;
  }

  console.log(
    `Migrated for user ${userId}: ${insertedTasks}/${legacyTasks.length} tasks, ${insertedSections}/${legacySections.length} sections.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
