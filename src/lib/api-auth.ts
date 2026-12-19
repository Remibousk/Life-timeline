import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { StorageValidationError } from './storage';

export type AuthResult =
  | { userId: string; response: null }
  | { userId: null; response: NextResponse };

export async function requireAuth(): Promise<AuthResult> {
  const { userId } = await auth();
  if (!userId) {
    return {
      userId: null,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }
  return { userId, response: null };
}

export type JsonParseResult =
  | { data: unknown; response: null }
  | { data: null; response: NextResponse };

export async function parseJsonBody(request: NextRequest): Promise<JsonParseResult> {
  try {
    const data = await request.json();
    return { data, response: null };
  } catch {
    return {
      data: null,
      response: NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 }),
    };
  }
}

export function handleApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: 'Validation error', details: error.issues },
      { status: 400 }
    );
  }

  if (error instanceof StorageValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  console.error(`${fallbackMessage}:`, error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
