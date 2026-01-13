import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createGoalSchema } from '@/lib/schemas';
import { getGoals, createGoal as createGoalInDb } from '@/lib/storage';
import { Goal } from '@/types/goals';

export async function GET() {
  try {
    const goals = await getGoals();
    return NextResponse.json(goals);
  } catch (error) {
    console.error('Error fetching goals:', error);
    return NextResponse.json({ error: 'Failed to fetch goals' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createGoalSchema.parse(body);
    
    const now = new Date().toISOString();
    const goal: Goal = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    
    await createGoalInDb(goal);
    
    return NextResponse.json(goal, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error creating goal:', error);
    return NextResponse.json({ error: 'Failed to create goal' }, { status: 500 });
  }
}
