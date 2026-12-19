import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import {
  getTasks,
  createTask,
  createTasksBulk,
  deleteTasksBulk,
  updateTask,
  deleteTask,
  getSections,
  createSection,
  deleteSection,
  StorageValidationError,
} from './storage';
import type { Task, Section } from '@/types/goals';

function makeTask(overrides: Partial<Task> & { id: string; title: string }): Task {
  return {
    description: '',
    completed: false,
    dependencies: [],
    tags: [],
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeSection(overrides: Partial<Section> & { id: string; title: string }): Section {
  return {
    order: 0,
    collapsed: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('storage (locked atomic JSON fallback & multi-tenant isolation)', () => {
  let tempDir: string;
  let originalDataDir: string | undefined;
  let originalMongoUri: string | undefined;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'life-timeline-test-'));
    originalDataDir = process.env.LIFE_TIMELINE_DATA_DIR;
    originalMongoUri = process.env.MONGODB_URI;
    process.env.LIFE_TIMELINE_DATA_DIR = tempDir;
    delete process.env.MONGODB_URI;
  });

  afterEach(async () => {
    if (originalDataDir === undefined) delete process.env.LIFE_TIMELINE_DATA_DIR;
    else process.env.LIFE_TIMELINE_DATA_DIR = originalDataDir;

    if (originalMongoUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalMongoUri;

    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('isolates tasks and sections strictly per userId', async () => {
    await createTask('user-a', makeTask({ id: 't1', title: 'User A Private Goal' }));
    await createTask('user-b', makeTask({ id: 't2', title: 'User B Private Goal' }));

    const tasksA = await getTasks('user-a');
    const tasksB = await getTasks('user-b');

    expect(tasksA.map((t) => t.id)).toEqual(['t1']);
    expect(tasksB.map((t) => t.id)).toEqual(['t2']);

    // User B cannot update or delete User A's task
    expect(await updateTask('user-b', 't1', { title: 'Hacked' })).toBeNull();
    expect((await deleteTask('user-b', 't1')).deleted).toBe(false);
    expect((await getTasks('user-a'))[0].title).toBe('User A Private Goal');
  });

  it('handles concurrent writes safely without losing tasks', async () => {
    const writes = Array.from({ length: 15 }, (_, i) =>
      createTask('user-concurrent', makeTask({ id: `t-${i}`, title: `Task ${i}`, order: i }))
    );
    await Promise.all(writes);

    const saved = await getTasks('user-concurrent');
    expect(saved).toHaveLength(15);
  });

  it('recursively cascade-deletes descendants and cleans up all dependencies', async () => {
    const userId = 'user-cascade';
    await createTask(userId, makeTask({ id: 'root', title: 'Root' }));
    await createTask(userId, makeTask({ id: 'child', title: 'Child', parentId: 'root' }));
    await createTask(userId, makeTask({ id: 'grandchild', title: 'Grandchild', parentId: 'child' }));
    await createTask(
      userId,
      makeTask({
        id: 'dependent',
        title: 'Dependent',
        dependencies: ['root', 'child', 'grandchild'],
      })
    );

    const { deleted, deletedIds } = await deleteTask(userId, 'root');
    expect(deleted).toBe(true);
    expect(new Set(deletedIds)).toEqual(new Set(['root', 'child', 'grandchild']));

    const remaining = await getTasks(userId);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe('dependent');
    expect(remaining[0].dependencies).toEqual([]);
  });

  it('rejects circular parent and dependency graphs', async () => {
    const userId = 'user-cycles';
    await createTask(userId, makeTask({ id: 'a', title: 'Task A' }));
    await createTask(userId, makeTask({ id: 'b', title: 'Task B', parentId: 'a', dependencies: ['a'] }));

    await expect(updateTask(userId, 'a', { parentId: 'b' })).rejects.toThrow(
      StorageValidationError
    );
    await expect(updateTask(userId, 'a', { dependencies: ['b'] })).rejects.toThrow(
      StorageValidationError
    );
  });

  it('unassigns sectionId on tasks when a section is deleted', async () => {
    const userId = 'user-sections';
    await createSection(userId, makeSection({ id: 'sec-1', title: 'Work' }));
    await createTask(userId, makeTask({ id: 't1', title: 'Launch', sectionId: 'sec-1' }));

    expect(await deleteSection(userId, 'sec-1')).toBe(true);
    expect(await getSections(userId)).toEqual([]);
    expect((await getTasks(userId))[0].sectionId).toBeNull();
  });

  it('adopts legacy global tasks.json and sections.json once for the first user only', async () => {
    await fs.writeFile(
      path.join(tempDir, 'tasks.json'),
      JSON.stringify([makeTask({ id: 'legacy-1', title: 'Legacy Goal' })]),
      'utf-8'
    );
    await fs.writeFile(
      path.join(tempDir, 'sections.json'),
      JSON.stringify([makeSection({ id: 'legacy-sec', title: 'Legacy Section' })]),
      'utf-8'
    );

    const firstUserTasks = await getTasks('owner-user');
    const firstUserSections = await getSections('owner-user');
    expect(firstUserTasks.map((t) => t.id)).toEqual(['legacy-1']);
    expect(firstUserSections.map((s) => s.id)).toEqual(['legacy-sec']);

    // Subsequent user does NOT inherit legacy files
    expect(await getTasks('second-user')).toEqual([]);
    expect(await getSections('second-user')).toEqual([]);
  });

  it('supports bulk create and bulk rollback delete', async () => {
    const userId = 'user-bulk';
    await createTasksBulk(userId, [
      makeTask({ id: 'b1', title: 'Bulk 1' }),
      makeTask({ id: 'b2', title: 'Bulk 2' }),
    ]);
    expect((await getTasks(userId)).map((t) => t.id)).toEqual(['b1', 'b2']);

    await deleteTasksBulk(userId, ['b1', 'b2']);
    expect(await getTasks(userId)).toEqual([]);
  });
});
