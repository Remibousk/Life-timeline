import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createTaskSchema } from '@/lib/schemas';
import { getTasks, createTask as createTaskInDb } from '@/lib/storage';
import { Task } from '@/types/goals';

export async function GET() {
  try {
    const tasks = await getTasks();
    return NextResponse.json(tasks);
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createTaskSchema.parse(body);
    
    const now = new Date().toISOString();
    const task: Task = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    
    await createTaskInDb(task);
    
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error creating task:', error);
    return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
  }
}
