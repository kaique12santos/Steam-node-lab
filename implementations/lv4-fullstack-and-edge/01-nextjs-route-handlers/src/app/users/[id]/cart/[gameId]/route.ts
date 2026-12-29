import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { HttpError, handleRouteError, parseIdParam } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; gameId: string }> }
) {
  try {
    const { id, gameId: rawGameId } = await context.params;
    const userId = parseIdParam(id);
    const gameId = parseIdParam(rawGameId);
    const db = getDb();

    const result = db
      .prepare('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
      .run(userId, gameId);

    if (result.changes === 0) {
      throw new HttpError(404, 'Item not found in cart');
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleRouteError(err);
  }
}
