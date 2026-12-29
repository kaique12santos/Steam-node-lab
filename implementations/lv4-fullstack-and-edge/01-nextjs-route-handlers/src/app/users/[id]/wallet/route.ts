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

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);

    let body: { amount_cents?: unknown };
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, 'Invalid JSON body');
    }

    const amount = body?.amount_cents;
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
      throw new HttpError(400, 'amount_cents must be a positive integer');
    }

    const db = getDb();
    const result = db
      .prepare('UPDATE users SET balance_cents = balance_cents + ? WHERE id = ?')
      .run(amount, userId);

    if (result.changes === 0) {
      throw new HttpError(404, 'User not found');
    }

    const updated = db
      .prepare('SELECT id, username, balance_cents, created_at FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow;

    return NextResponse.json(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}
