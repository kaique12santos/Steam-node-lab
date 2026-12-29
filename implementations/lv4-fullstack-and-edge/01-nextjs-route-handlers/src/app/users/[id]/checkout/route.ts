import { NextRequest, NextResponse } from 'next/server';
import { runInTransaction } from '@/lib/db';
import { HttpError, handleRouteError, parseIdParam } from '@/lib/errors';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CheckoutItemRow {
  game_id: number;
  price_cents: number;
}

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = parseIdParam(id);

    const result = runInTransaction((db) => {
      const user = db
        .prepare('SELECT id, balance_cents FROM users WHERE id = ?')
        .get(userId) as unknown as UserBalanceRow | undefined;

      if (!user) {
        throw new HttpError(404, 'User not found');
      }

      const items = db
        .prepare(`
          SELECT g.id AS game_id, g.price_cents
          FROM cart_items ci
          JOIN games g ON g.id = ci.game_id
          WHERE ci.user_id = ?
          ORDER BY g.id ASC
        `)
        .all(userId) as unknown as CheckoutItemRow[];

      if (items.length === 0) {
        throw new HttpError(400, 'Cart is empty');
      }

      const ownsGameStmt = db.prepare(
        'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?'
      );

      for (const item of items) {
        if (ownsGameStmt.get(userId, item.game_id)) {
          throw new HttpError(409, `User already owns game ${item.game_id}`);
        }
      }

      const totalPaidCents = items.reduce((sum, item) => sum + item.price_cents, 0);
      if (user.balance_cents < totalPaidCents) {
        throw new HttpError(422, 'Insufficient balance');
      }

      db.prepare('UPDATE users SET balance_cents = balance_cents - ? WHERE id = ?').run(
        totalPaidCents,
        userId
      );

      const insertLibraryStmt = db.prepare(
        'INSERT INTO user_library (user_id, game_id, price_paid_cents) VALUES (?, ?, ?)'
      );
      for (const item of items) {
        insertLibraryStmt.run(userId, item.game_id, item.price_cents);
      }

      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);

      return {
        purchased_games: items.map((item) => item.game_id),
        total_paid_cents: totalPaidCents,
        remaining_balance_cents: user.balance_cents - totalPaidCents,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
