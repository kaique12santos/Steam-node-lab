import { Hono } from 'hono';
import { db, runInTransaction } from '../db.ts';
import { HttpError } from '../errors.ts';
import { parseIdParam } from './users.ts';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CheckoutItemRow {
  game_id: number;
  price_cents: number;
}

const getUserStmt = db.prepare(`
  SELECT id, balance_cents
  FROM users
  WHERE id = ?
`);

const getCartItemsStmt = db.prepare(`
  SELECT g.id AS game_id, g.price_cents
  FROM cart_items ci
  JOIN games g ON g.id = ci.game_id
  WHERE ci.user_id = ?
  ORDER BY g.id ASC
`);

const ownsGameStmt = db.prepare(`
  SELECT 1
  FROM user_library
  WHERE user_id = ? AND game_id = ?
`);

const debitBalanceStmt = db.prepare(`
  UPDATE users
  SET balance_cents = balance_cents - ?
  WHERE id = ?
`);

const insertLibraryStmt = db.prepare(`
  INSERT INTO user_library (user_id, game_id, price_paid_cents)
  VALUES (?, ?, ?)
`);

const clearCartStmt = db.prepare(`
  DELETE FROM cart_items
  WHERE user_id = ?
`);

export const checkoutRoutes = new Hono();

checkoutRoutes.post('/', (c) => {
  const userId = parseIdParam(c.req.param('id'));

  const result = runInTransaction(() => {
    const user = getUserStmt.get(userId) as UserBalanceRow | undefined;
    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    const items = getCartItemsStmt.all(userId) as unknown as CheckoutItemRow[];
    if (items.length === 0) {
      throw new HttpError(400, 'Cart is empty');
    }

    for (const item of items) {
      if (ownsGameStmt.get(userId, item.game_id)) {
        throw new HttpError(409, `User already owns game ${item.game_id}`);
      }
    }

    const totalPaidCents = items.reduce((sum, item) => sum + item.price_cents, 0);
    if (user.balance_cents < totalPaidCents) {
      throw new HttpError(422, 'Insufficient balance');
    }

    debitBalanceStmt.run(totalPaidCents, userId);

    for (const item of items) {
      insertLibraryStmt.run(userId, item.game_id, item.price_cents);
    }

    clearCartStmt.run(userId);

    return {
      purchased_games: items.map((item) => item.game_id),
      total_paid_cents: totalPaidCents,
      remaining_balance_cents: user.balance_cents - totalPaidCents,
    };
  });

  return c.json(result, 201);
});
