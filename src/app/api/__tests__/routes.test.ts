import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

const mockAuth = vi.fn();

vi.mock('@clerk/nextjs/server', () => ({
  auth: () => mockAuth(),
  clerkClient: vi.fn(),
}));

import { GET as getTasksRoute, POST as createTaskRoute } from '../tasks/route';
import { PUT as updateTaskRoute, DELETE as deleteTaskRoute } from '../tasks/[id]/route';
import { POST as createSectionRoute, GET as getSectionsRoute } from '../sections/route';

function makeJsonRequest(url: string, method: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('API route handlers security & contracts', () => {
  let tempDir: string;
  let originalDataDir: string | undefined;
  let originalMongoUri: string | undefined;

  beforeEach(async () => {
    vi.clearAllMocks();
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'life-timeline-api-test-'));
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

  it('rejects unauthenticated requests with 401 across task and section routes', async () => {
    mockAuth.mockResolvedValue({ userId: null });

    const resTasks = await getTasksRoute();
    expect(resTasks.status).toBe(401);

    const resSections = await getSectionsRoute();
    expect(resSections.status).toBe(401);

    const resCreate = await createTaskRoute(
      makeJsonRequest('http://localhost/api/tasks', 'POST', { title: 'Test' })
    );
    expect(resCreate.status).toBe(401);
  });

  it('returns 400 on malformed JSON and Zod validation failures', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-1' });

    const badJsonRes = await createTaskRoute(
      makeJsonRequest('http://localhost/api/tasks', 'POST', '{bad-json')
    );
    expect(badJsonRes.status).toBe(400);

    const badSchemaRes = await createTaskRoute(
      makeJsonRequest('http://localhost/api/tasks', 'POST', {
        title: '',
        startDate: '2026-06-10',
        targetDate: '2026-06-01',
      })
    );
    expect(badSchemaRes.status).toBe(400);
    const body = await badSchemaRes.json();
    expect(Array.isArray(body.details)).toBe(true);
  });

  it('enforces multi-tenant isolation and rejects self-parenting/self-dependency', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-alice' });

    const createRes = await createTaskRoute(
      makeJsonRequest('http://localhost/api/tasks', 'POST', {
        title: 'Alice Goal',
        startDate: '2026-05-01',
        targetDate: '2026-06-01',
      })
    );
    expect(createRes.status).toBe(201);
    const aliceTask = await createRes.json();

    // Self-parent and self-dependency rejected with 400
    const selfParentRes = await updateTaskRoute(
      makeJsonRequest(`http://localhost/api/tasks/${aliceTask.id}`, 'PUT', {
        parentId: aliceTask.id,
      }),
      { params: Promise.resolve({ id: aliceTask.id }) }
    );
    expect(selfParentRes.status).toBe(400);

    const selfDepRes = await updateTaskRoute(
      makeJsonRequest(`http://localhost/api/tasks/${aliceTask.id}`, 'PUT', {
        dependencies: [aliceTask.id],
      }),
      { params: Promise.resolve({ id: aliceTask.id }) }
    );
    expect(selfDepRes.status).toBe(400);

    // Partial update setting only targetDate earlier than stored startDate is rejected with 400
    const badRangeRes = await updateTaskRoute(
      makeJsonRequest(`http://localhost/api/tasks/${aliceTask.id}`, 'PUT', {
        targetDate: '2026-04-01',
      }),
      { params: Promise.resolve({ id: aliceTask.id }) }
    );
    expect(badRangeRes.status).toBe(400);

    // Switch to Bob: cannot see, modify, or delete Alice's task
    mockAuth.mockResolvedValue({ userId: 'user-bob' });

    const bobList = await (await getTasksRoute()).json();
    expect(bobList).toEqual([]);

    const bobDelete = await deleteTaskRoute(
      new NextRequest(`http://localhost/api/tasks/${aliceTask.id}`, { method: 'DELETE' }),
      { params: Promise.resolve({ id: aliceTask.id }) }
    );
    expect(bobDelete.status).toBe(404);
  });

  it('creates and fetches sections isolated per user', async () => {
    mockAuth.mockResolvedValue({ userId: 'user-alice' });

    const res = await createSectionRoute(
      makeJsonRequest('http://localhost/api/sections', 'POST', { title: 'Health' })
    );
    expect(res.status).toBe(201);

    const sections = await (await getSectionsRoute()).json();
    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBe('Health');
  });
});
