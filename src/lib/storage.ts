import { promises as fs } from 'fs';
import path from 'path';
import { createHash, randomUUID } from 'crypto';
import { Task, Section } from '@/types/goals';
import { getDatabase, isMongoConfigured, COLLECTIONS } from './mongodb';

export class StorageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageValidationError';
  }
}

interface TaskDoc extends Task {
  userId: string;
}

interface SectionDoc extends Section {
  userId: string;
}

// ============ Local JSON Fallback Helpers (Locked & Atomic) ============

let vercelTmpWarned = false;

function getBaseDataDir(): string {
  if (process.env.LIFE_TIMELINE_DATA_DIR) {
    return process.env.LIFE_TIMELINE_DATA_DIR;
  }
  if (process.env.VERCEL) {
    if (!vercelTmpWarned) {
      vercelTmpWarned = true;
      console.warn(
        '[storage] MONGODB_URI is not set on Vercel; falling back to ephemeral /tmp storage. Configure MONGODB_URI for durable multi-user persistence.'
      );
    }
    return path.join('/tmp', 'life-timeline-data');
  }
  return path.join(process.cwd(), 'data');
}

function getUserDataDir(userId: string): string {
  const hash = createHash('sha256').update(userId).digest('hex').slice(0, 32);
  return path.join(getBaseDataDir(), 'users', hash);
}

// In-process async mutex per lock key to prevent read-modify-write races
const lockChains = new Map<string, Promise<unknown>>();

async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = lockChains.get(key) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  lockChains.set(key, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (lockChains.get(key) === chained) {
      lockChains.delete(key);
    }
  }
}

async function readJsonArray<T>(filePath: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeJsonAtomic<T>(filePath: string, data: T[]): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  await fs.rename(tempPath, filePath);
}

function getUserTasksFile(userId: string): string {
  return path.join(getUserDataDir(userId), 'tasks.json');
}

function getUserSectionsFile(userId: string): string {
  return path.join(getUserDataDir(userId), 'sections.json');
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * One-time automatic migration for local flat-file storage:
 * Adopts legacy global `data/tasks.json` and `data/sections.json` into the first eligible user's
 * scoped directory and writes a marker file so subsequent accounts start with empty workspaces.
 */
async function maybeAdoptLegacyFiles(userId: string): Promise<void> {
  const allowedUserId = process.env.LEGACY_MIGRATION_USER_ID?.trim();
  if (allowedUserId && allowedUserId !== userId) return;

  const baseDir = getBaseDataDir();
  const markerPath = path.join(baseDir, '.legacy-migrated');
  if (await fileExists(markerPath)) return;

  await withLock(`legacy-migration:${baseDir}`, async () => {
    if (await fileExists(markerPath)) return;

    const legacyTasksPath = path.join(baseDir, 'tasks.json');
    const legacySectionsPath = path.join(baseDir, 'sections.json');
    const hasLegacyTasks = await fileExists(legacyTasksPath);
    const hasLegacySections = await fileExists(legacySectionsPath);
    if (!hasLegacyTasks && !hasLegacySections) return;

    const userTasksPath = getUserTasksFile(userId);
    const userSectionsPath = getUserSectionsFile(userId);

    if (hasLegacyTasks && !(await fileExists(userTasksPath))) {
      const legacyTasks = await readJsonArray<Task>(legacyTasksPath);
      if (legacyTasks.length > 0) {
        await writeJsonAtomic(userTasksPath, legacyTasks);
      }
    }

    if (hasLegacySections && !(await fileExists(userSectionsPath))) {
      const legacySections = await readJsonArray<Section>(legacySectionsPath);
      if (legacySections.length > 0) {
        await writeJsonAtomic(userSectionsPath, legacySections);
      }
    }

    await fs.mkdir(baseDir, { recursive: true });
    const markerTmp = `${markerPath}.${process.pid}.${randomUUID()}.tmp`;
    await fs.writeFile(
      markerTmp,
      JSON.stringify(
        {
          migratedAt: new Date().toISOString(),
          userHash: createHash('sha256').update(userId).digest('hex').slice(0, 32),
        },
        null,
        2
      ),
      'utf-8'
    );
    await fs.rename(markerTmp, markerPath);
  });
}

// ============ Graph & Cascade Helpers ============

function collectDescendantIds(tasks: Task[], rootId: string): string[] {
  const toDelete = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const task of tasks) {
      if (task.parentId && toDelete.has(task.parentId) && !toDelete.has(task.id)) {
        toDelete.add(task.id);
        added = true;
      }
    }
  }
  return Array.from(toDelete);
}

function assertNoParentCycle(tasks: Task[], taskId: string, newParentId: string | null | undefined) {
  if (!newParentId) return;
  if (newParentId === taskId) {
    throw new StorageValidationError('A task cannot be its own parent');
  }
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>([taskId]);
  let cursor: string | null | undefined = newParentId;
  while (cursor) {
    if (visited.has(cursor)) {
      throw new StorageValidationError('Circular parent hierarchy is not allowed');
    }
    visited.add(cursor);
    cursor = byId.get(cursor)?.parentId;
  }
}

function assertNoDependencyCycle(tasks: Task[], taskId: string, newDependencies: string[] | undefined) {
  if (!newDependencies || newDependencies.length === 0) return;
  if (newDependencies.includes(taskId)) {
    throw new StorageValidationError('A task cannot depend on itself');
  }
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const stack = [...newDependencies];
  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === taskId) {
      throw new StorageValidationError('Circular task dependencies are not allowed');
    }
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const current = byId.get(currentId);
    if (!current) continue;
    for (const dep of current.dependencies) {
      if (!visited.has(dep)) stack.push(dep);
    }
  }
}

function stripTaskMeta(doc: TaskDoc & { _id?: unknown }): Task {
  const { _id: _mongoId, userId: _ownerId, ...task } = doc;
  void _mongoId;
  void _ownerId;
  return task;
}

function stripSectionMeta(doc: SectionDoc & { _id?: unknown }): Section {
  const { _id: _mongoId, userId: _ownerId, ...section } = doc;
  void _mongoId;
  void _ownerId;
  return section;
}

// ============ Task Functions ============

export async function getTasks(userId: string): Promise<Task[]> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    const docs = await db.collection<TaskDoc>(COLLECTIONS.TASKS).find({ userId }).toArray();
    return docs.map(stripTaskMeta);
  }

  await maybeAdoptLegacyFiles(userId);
  return withLock(`tasks:${userId}`, () => readJsonArray<Task>(getUserTasksFile(userId)));
}

export async function getTaskById(userId: string, id: string): Promise<Task | null> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    const doc = await db.collection<TaskDoc>(COLLECTIONS.TASKS).findOne({ userId, id });
    return doc ? stripTaskMeta(doc) : null;
  }

  const tasks = await getTasks(userId);
  return tasks.find((t) => t.id === id) || null;
}

export async function createTask(userId: string, task: Task): Promise<Task> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    if (task.parentId || task.dependencies.length > 0) {
      const existing = await getTasks(userId);
      assertNoParentCycle(existing, task.id, task.parentId);
      assertNoDependencyCycle(existing, task.id, task.dependencies);
    }
    await db.collection<TaskDoc>(COLLECTIONS.TASKS).insertOne({ ...task, userId });
    return task;
  }

  return withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const tasks = await readJsonArray<Task>(file);
    assertNoParentCycle(tasks, task.id, task.parentId);
    assertNoDependencyCycle(tasks, task.id, task.dependencies);
    tasks.push(task);
    await writeJsonAtomic(file, tasks);
    return task;
  });
}

export async function createTasksBulk(userId: string, newTasks: Task[]): Promise<Task[]> {
  if (newTasks.length === 0) return [];

  if (isMongoConfigured()) {
    const db = await getDatabase();
    await db
      .collection<TaskDoc>(COLLECTIONS.TASKS)
      .insertMany(newTasks.map((t) => ({ ...t, userId })));
    return newTasks;
  }

  await maybeAdoptLegacyFiles(userId);
  return withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const tasks = await readJsonArray<Task>(file);
    tasks.push(...newTasks);
    await writeJsonAtomic(file, tasks);
    return newTasks;
  });
}

export async function deleteTasksBulk(userId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;

  if (isMongoConfigured()) {
    const db = await getDatabase();
    await db.collection<TaskDoc>(COLLECTIONS.TASKS).deleteMany({ userId, id: { $in: ids } });
    return;
  }

  await withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const idSet = new Set(ids);
    const tasks = await readJsonArray<Task>(file);
    const remaining = tasks.filter((t) => !idSet.has(t.id));
    if (remaining.length !== tasks.length) {
      await writeJsonAtomic(file, remaining);
    }
  });
}

export async function updateTask(
  userId: string,
  id: string,
  updates: Partial<Task>
): Promise<Task | null> {
  const safeUpdates = { ...updates };
  delete safeUpdates.id;
  delete safeUpdates.createdAt;
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getDatabase();
    const collection = db.collection<TaskDoc>(COLLECTIONS.TASKS);
    const existingTasks =
      safeUpdates.parentId !== undefined || safeUpdates.dependencies !== undefined
        ? await getTasks(userId)
        : null;

    if (existingTasks) {
      assertNoParentCycle(existingTasks, id, safeUpdates.parentId);
      assertNoDependencyCycle(existingTasks, id, safeUpdates.dependencies);
    }

    const updated = await collection.findOneAndUpdate(
      { userId, id },
      { $set: { ...safeUpdates, updatedAt: now } },
      { returnDocument: 'after' }
    );
    return updated ? stripTaskMeta(updated) : null;
  }

  return withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const tasks = await readJsonArray<Task>(file);
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return null;

    assertNoParentCycle(tasks, id, safeUpdates.parentId);
    assertNoDependencyCycle(tasks, id, safeUpdates.dependencies);

    tasks[index] = { ...tasks[index], ...safeUpdates, updatedAt: now };
    await writeJsonAtomic(file, tasks);
    return tasks[index];
  });
}

export async function deleteTask(
  userId: string,
  id: string
): Promise<{ deleted: boolean; deletedIds: string[] }> {
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getDatabase();
    const collection = db.collection<TaskDoc>(COLLECTIONS.TASKS);
    const allTasks = await getTasks(userId);
    if (!allTasks.some((t) => t.id === id)) {
      return { deleted: false, deletedIds: [] };
    }

    const deletedIds = collectDescendantIds(allTasks, id);
    await collection.deleteMany({ userId, id: { $in: deletedIds } });
    await collection.updateMany(
      { userId, dependencies: { $in: deletedIds } },
      {
        $pull: { dependencies: { $in: deletedIds } },
        $set: { updatedAt: now },
      }
    );
    return { deleted: true, deletedIds };
  }

  return withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const tasks = await readJsonArray<Task>(file);
    if (!tasks.some((t) => t.id === id)) {
      return { deleted: false, deletedIds: [] };
    }

    const deletedIds = collectDescendantIds(tasks, id);
    const deletedSet = new Set(deletedIds);
    const remaining = tasks
      .filter((t) => !deletedSet.has(t.id))
      .map((task) => {
        if (task.dependencies.some((depId) => deletedSet.has(depId))) {
          return {
            ...task,
            dependencies: task.dependencies.filter((depId) => !deletedSet.has(depId)),
            updatedAt: now,
          };
        }
        return task;
      });

    await writeJsonAtomic(file, remaining);
    return { deleted: true, deletedIds };
  });
}

// ============ Section Functions ============

export async function getSections(userId: string): Promise<Section[]> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    const docs = await db.collection<SectionDoc>(COLLECTIONS.SECTIONS).find({ userId }).toArray();
    return docs.map(stripSectionMeta);
  }

  await maybeAdoptLegacyFiles(userId);
  return withLock(`sections:${userId}`, () => readJsonArray<Section>(getUserSectionsFile(userId)));
}

export async function getSectionById(userId: string, id: string): Promise<Section | null> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    const doc = await db.collection<SectionDoc>(COLLECTIONS.SECTIONS).findOne({ userId, id });
    return doc ? stripSectionMeta(doc) : null;
  }

  const sections = await getSections(userId);
  return sections.find((s) => s.id === id) || null;
}

export async function createSection(userId: string, section: Section): Promise<Section> {
  if (isMongoConfigured()) {
    const db = await getDatabase();
    await db.collection<SectionDoc>(COLLECTIONS.SECTIONS).insertOne({ ...section, userId });
    return section;
  }

  return withLock(`sections:${userId}`, async () => {
    const file = getUserSectionsFile(userId);
    const sections = await readJsonArray<Section>(file);
    sections.push(section);
    await writeJsonAtomic(file, sections);
    return section;
  });
}

export async function updateSection(
  userId: string,
  id: string,
  updates: Partial<Section>
): Promise<Section | null> {
  const safeUpdates = { ...updates };
  delete safeUpdates.id;
  delete safeUpdates.createdAt;
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getDatabase();
    const updated = await db.collection<SectionDoc>(COLLECTIONS.SECTIONS).findOneAndUpdate(
      { userId, id },
      { $set: { ...safeUpdates, updatedAt: now } },
      { returnDocument: 'after' }
    );
    return updated ? stripSectionMeta(updated) : null;
  }

  return withLock(`sections:${userId}`, async () => {
    const file = getUserSectionsFile(userId);
    const sections = await readJsonArray<Section>(file);
    const index = sections.findIndex((s) => s.id === id);
    if (index === -1) return null;

    sections[index] = { ...sections[index], ...safeUpdates, updatedAt: now };
    await writeJsonAtomic(file, sections);
    return sections[index];
  });
}

export async function deleteSection(userId: string, id: string): Promise<boolean> {
  const now = new Date().toISOString();

  if (isMongoConfigured()) {
    const db = await getDatabase();
    const deleteResult = await db
      .collection<SectionDoc>(COLLECTIONS.SECTIONS)
      .deleteOne({ userId, id });
    if (deleteResult.deletedCount === 0) return false;

    await db
      .collection<TaskDoc>(COLLECTIONS.TASKS)
      .updateMany({ userId, sectionId: id }, { $set: { sectionId: null, updatedAt: now } });
    return true;
  }

  const deleted = await withLock(`sections:${userId}`, async () => {
    const file = getUserSectionsFile(userId);
    const sections = await readJsonArray<Section>(file);
    const filtered = sections.filter((s) => s.id !== id);
    if (filtered.length === sections.length) return false;
    await writeJsonAtomic(file, filtered);
    return true;
  });

  if (!deleted) return false;

  await withLock(`tasks:${userId}`, async () => {
    const file = getUserTasksFile(userId);
    const tasks = await readJsonArray<Task>(file);
    let changed = false;
    const updated = tasks.map((task) => {
      if (task.sectionId === id) {
        changed = true;
        return { ...task, sectionId: null, updatedAt: now };
      }
      return task;
    });
    if (changed) {
      await writeJsonAtomic(file, updated);
    }
  });

  return true;
}
