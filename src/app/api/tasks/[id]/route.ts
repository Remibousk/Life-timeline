import { NextRequest, NextResponse } from 'next/server';
import { updateTaskSchema } from '@/lib/schemas';
import { getTaskById, updateTask, deleteTask } from '@/lib/storage';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const task = await getTaskById(id);

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json(task);
  } catch (error) {
    return handleApiError(error, 'Failed to fetch task');
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const validated = updateTaskSchema.parse(parsed.data);

    if (validated.parentId === id) {
      return NextResponse.json(
        { error: 'A task cannot be its own parent' },
        { status: 400 }
      );
    }

    if (validated.dependencies?.includes(id)) {
      return NextResponse.json(
        { error: 'A task cannot depend on itself' },
        { status: 400 }
      );
    }

    const existingTask = await getTaskById(id);
    if (!existingTask) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    const effectiveStart =
      validated.startDate !== undefined ? validated.startDate : existingTask.startDate;
    const effectiveTarget =
      validated.targetDate !== undefined ? validated.targetDate : existingTask.targetDate;
    if (effectiveStart && effectiveTarget && effectiveTarget.slice(0, 10) < effectiveStart.slice(0, 10)) {
      return NextResponse.json(
        { error: 'targetDate must be on or after startDate' },
        { status: 400 }
      );
    }

    const updatedTask = await updateTask(id, validated);

    if (!updatedTask) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json(updatedTask);
  } catch (error) {
    return handleApiError(error, 'Failed to update task');
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const deleted = await deleteTask(id);

    if (!deleted) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, 'Failed to delete task');
  }
}
