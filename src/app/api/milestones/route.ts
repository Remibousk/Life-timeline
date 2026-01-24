import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createMilestoneSchema } from '@/lib/schemas';
import { getMilestones, createMilestone as createMilestoneInDb, getMilestonesByTaskId, getMilestonesByGoalId } from '@/lib/storage';
import { Milestone } from '@/types/goals';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');
    const goalId = searchParams.get('goalId'); // Legacy support
    
    let milestones: Milestone[];
    if (taskId) {
      milestones = await getMilestonesByTaskId(taskId);
    } else if (goalId) {
      milestones = await getMilestonesByGoalId(goalId);
    } else {
      milestones = await getMilestones();
    }
    
    return NextResponse.json(milestones);
  } catch (error) {
    console.error('Error fetching milestones:', error);
    return NextResponse.json({ error: 'Failed to fetch milestones' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createMilestoneSchema.parse(body);
    
    const now = new Date().toISOString();
    const milestone: Milestone = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    
    await createMilestoneInDb(milestone);
    
    return NextResponse.json(milestone, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error creating milestone:', error);
    return NextResponse.json({ error: 'Failed to create milestone' }, { status: 500 });
  }
}
