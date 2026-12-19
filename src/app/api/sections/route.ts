import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createSectionSchema } from '@/lib/schemas';
import { getSections, createSection as createSectionInDb } from '@/lib/storage';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';
import { Section } from '@/types/goals';

export async function GET() {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const sections = await getSections(authResult.userId);
    return NextResponse.json(sections);
  } catch (error) {
    return handleApiError(error, 'Failed to fetch sections');
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const parsed = await parseJsonBody(request);
    if (parsed.response) return parsed.response;

    const validated = createSectionSchema.parse(parsed.data);

    const now = new Date().toISOString();
    const section: Section = {
      ...validated,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };

    await createSectionInDb(authResult.userId, section);

    return NextResponse.json(section, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create section');
  }
}
