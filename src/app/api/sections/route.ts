import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createSectionSchema } from '@/lib/schemas';
import { getSections, createSection as createSectionInDb } from '@/lib/storage';
import { Section } from '@/types/goals';

export async function GET() {
  try {
    const sections = await getSections();
    return NextResponse.json(sections);
  } catch (error) {
    console.error('Error fetching sections:', error);
    return NextResponse.json({ error: 'Failed to fetch sections' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createSectionSchema.parse(body);
    
    const now = new Date().toISOString();
    const section: Section = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
    
    await createSectionInDb(section);
    
    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error creating section:', error);
    return NextResponse.json({ error: 'Failed to create section' }, { status: 500 });
  }
}
