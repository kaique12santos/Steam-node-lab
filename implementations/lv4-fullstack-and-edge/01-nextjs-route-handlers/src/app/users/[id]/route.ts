import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { HttpError, handleRouteError, parseIdParam } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface UserRow {
  id: number;
  username: string;
  balance_cents: number;
  created_at: string;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);
    const db = getDb();

    const user = db
      .prepare('SELECT id, username, balance_cents, created_at FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow | undefined;

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    return NextResponse.json(user);
  } catch (err) {
    return handleRouteError(err);
  }
}
