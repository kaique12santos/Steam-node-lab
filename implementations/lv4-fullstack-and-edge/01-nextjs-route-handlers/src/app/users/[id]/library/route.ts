import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { HttpError, handleRouteError, parseIdParam } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);
    const db = getDb();

    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    const items = db
      .prepare(`
        SELECT
          g.id AS game_id,
          g.title,
          g.genre,
          ul.price_paid_cents,
          ul.purchased_at
        FROM user_library ul
        JOIN games g ON g.id = ul.game_id
        WHERE ul.user_id = ?
        ORDER BY ul.purchased_at DESC, g.id ASC
      `)
      .all(userId);

    return NextResponse.json({ items });
  } catch (err) {
    return handleRouteError(err);
  }
}
