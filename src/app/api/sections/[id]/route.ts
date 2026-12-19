import { NextRequest, NextResponse } from 'next/server';
import { updateSectionSchema } from '@/lib/schemas';
import { getSectionById, updateSection, deleteSection } from '@/lib/storage';
import { requireAuth, parseJsonBody, handleApiError } from '@/lib/api-auth';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth();
    if (authResult.response) return authResult.response;

    const { id } = await params;
    const section = await getSectionById(id);

    if (!section) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    return NextResponse.json(section);
  } catch (error) {
    return handleApiError(error, 'Failed to fetch section');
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

    const validated = updateSectionSchema.parse(parsed.data);

    const updatedSection = await updateSection(id, validated);

    if (!updatedSection) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    return NextResponse.json(updatedSection);
  } catch (error) {
    return handleApiError(error, 'Failed to update section');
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
    const deleted = await deleteSection(id);

    if (!deleted) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleApiError(error, 'Failed to delete section');
  }
}
