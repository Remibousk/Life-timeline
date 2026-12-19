import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createTaskSchema } from '@/lib/schemas';
import { getTasks, createTask as createTaskInDb } from '@/lib/storage';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';
import { Task } from '@/types/goals';

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const tasks = await getTasks(authResult.userId);
    return NextResponse.json(tasks);
  } catch (error) {
    return handleApiError(error, 'Failed to fetch tasks');
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const validated = createTaskSchema.parse(parsed.data);

    const now = new Date().toISOString();
    const task: Task = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };

    await createTaskInDb(authResult.userId, task);

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create task');
  }
}
