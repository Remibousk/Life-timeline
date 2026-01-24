import { NextRequest, NextResponse } from 'next/server';
import { updateSubtaskSchema } from '@/lib/schemas';
import { getSubtaskById, updateSubtask, deleteSubtask } from '@/lib/storage';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const subtask = await getSubtaskById(id);
    
    if (!subtask) {
      return NextResponse.json({ error: 'Subtask not found' }, { status: 404 });
    }
    
    return NextResponse.json(subtask);
  } catch (error) {
    console.error('Error fetching subtask:', error);
    return NextResponse.json({ error: 'Failed to fetch subtask' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const validated = updateSubtaskSchema.parse(body);
    
    const updatedSubtask = await updateSubtask(id, validated);
    
    if (!updatedSubtask) {
      return NextResponse.json({ error: 'Subtask not found' }, { status: 404 });
    }
    
    return NextResponse.json(updatedSubtask);
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      return NextResponse.json({ error: 'Validation error', details: error }, { status: 400 });
    }
    console.error('Error updating subtask:', error);
    return NextResponse.json({ error: 'Failed to update subtask' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const deleted = await deleteSubtask(id);
    
    if (!deleted) {
      return NextResponse.json({ error: 'Subtask not found' }, { status: 404 });
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting subtask:', error);
    return NextResponse.json({ error: 'Failed to delete subtask' }, { status: 500 });
  }
}
