import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { HttpError, handleRouteError, parseIdParam } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

interface GameBasicRow {
  id: number;
  title: string;
  price_cents: number;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);
    const db = getDb();

    if (!db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
      throw new HttpError(404, 'User not found');
    }

    const items = db
      .prepare(`
        SELECT
          g.id AS game_id,
          g.title,
          g.genre,
          g.price_cents,
          ci.added_at
        FROM cart_items ci
        JOIN games g ON g.id = ci.game_id
        WHERE ci.user_id = ?
        ORDER BY ci.added_at ASC, g.id ASC
      `)
      .all(userId) as unknown as CartItemRow[];

    const total_cents = items.reduce((sum, item) => sum + item.price_cents, 0);

    return NextResponse.json({ items, total_cents });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);

    let body: { game_id?: unknown };
    try {
      body = await request.json();
    } catch {
      throw new HttpError(400, 'Invalid JSON body');
    }

    const gameId = body?.game_id;
    if (typeof gameId !== 'number' || !Number.isInteger(gameId) || gameId <= 0) {
      throw new HttpError(400, 'game_id must be a positive integer');
    }

    const db = getDb();

    if (!db.prepare('SELECT id FROM users WHERE id = ?').get(userId)) {
      throw new HttpError(404, 'User not found');
    }

    const game = db
      .prepare('SELECT id, title, price_cents FROM games WHERE id = ?')
      .get(gameId) as unknown as GameBasicRow | undefined;

    if (!game) {
      throw new HttpError(404, 'Game not found');
    }

    if (
      db
        .prepare('SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?')
        .get(userId, gameId)
    ) {
      throw new HttpError(409, 'User already owns this game');
    }

    try {
      db.prepare('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)').run(
        userId,
        gameId
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('UNIQUE') || message.includes('PRIMARY KEY')) {
        throw new HttpError(409, 'Game is already in cart');
      }
      throw err;
    }

    return NextResponse.json(
      {
        user_id: userId,
        game_id: game.id,
        title: game.title,
        price_cents: game.price_cents,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
