import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createSubtaskSchema } from '@/lib/schemas';
import { getSubtasks, createSubtask as createSubtaskInDb, getSubtasksByTaskId } from '@/lib/storage';
import { Subtask } from '@/types/goals';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');
    
    let subtasks: Subtask[];
    if (taskId) {
      subtasks = await getSubtasksByTaskId(taskId);
    } else {
      subtasks = await getSubtasks();
    }
    
    return NextResponse.json(subtasks);
  } catch (error) {
    console.error('Error fetching subtasks:', error);
    return NextResponse.json({ error: 'Failed to fetch subtasks' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createSubtaskSchema.parse(body);
    
    const now = new Date().toISOString();
    const subtask: Subtask = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    
    await createSubtaskInDb(subtask);
    
    return NextResponse.json(subtask, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error creating subtask:', error);
    return NextResponse.json({ error: 'Failed to create subtask' }, { status: 500 });
  }
}
