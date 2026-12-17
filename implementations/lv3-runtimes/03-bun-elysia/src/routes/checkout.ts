import { Elysia, t } from 'elysia';
import { db } from '../db.ts';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CartCheckoutRow {
  game_id: number;
  price_cents: number;
}

export const checkoutRoutes = new Elysia().post(
  '/users/:id/checkout',
  ({ params, set }) => {
    const userId = Number(params.id);
    let inTransaction = false;

    try {
      db.exec('BEGIN IMMEDIATE');
      inTransaction = true;

      const user = db
        .query('SELECT id, balance_cents FROM users WHERE id = ?')
        .get(userId) as UserBalanceRow | null;

      if (!user) {
        db.exec('ROLLBACK');
        inTransaction = false;
        set.status = 404;
        return { error: 'User not found' };
      }

      const cartItems = db
        .query(
          `SELECT ci.game_id, g.price_cents
           FROM cart_items ci
           JOIN games g ON g.id = ci.game_id
           WHERE ci.user_id = ?
           ORDER BY ci.game_id ASC`,
        )
        .all(userId) as CartCheckoutRow[];

      if (cartItems.length === 0) {
        db.exec('ROLLBACK');
        inTransaction = false;
        set.status = 400;
        return { error: 'Cart is empty' };
      }

      const ownedStmt = db.query(
        'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?',
      );
      for (const item of cartItems) {
        if (ownedStmt.get(userId, item.game_id)) {
          db.exec('ROLLBACK');
          inTransaction = false;
          set.status = 409;
          return { error: `Game ${item.game_id} already owned` };
        }
      }

      const totalPaid = cartItems.reduce(
        (sum, item) => sum + item.price_cents,
        0,
      );

      if (user.balance_cents < totalPaid) {
        db.exec('ROLLBACK');
        inTransaction = false;
        set.status = 422;
        return { error: 'Insufficient balance' };
      }

      const remainingBalance = user.balance_cents - totalPaid;

      db.query('UPDATE users SET balance_cents = ? WHERE id = ?').run(
        remainingBalance,
        userId,
      );

      const insertLibraryStmt = db.query(
        'INSERT INTO user_library (user_id, game_id, price_paid_cents) VALUES (?, ?, ?)',
      );
      for (const item of cartItems) {
        insertLibraryStmt.run(userId, item.game_id, item.price_cents);
      }

      db.query('DELETE FROM cart_items WHERE user_id = ?').run(userId);

      db.exec('COMMIT');
      inTransaction = false;

      set.status = 201;
      return {
        purchased_games: cartItems.map((item) => item.game_id),
        total_paid_cents: totalPaid,
        remaining_balance_cents: remainingBalance,
      };
    } catch (err) {
      if (inTransaction) {
        db.exec('ROLLBACK');
      }
      throw err;
    }
  },
  {
    params: t.Object({
      id: t.String({ pattern: '^[1-9]\\d*$' }),
    }),
  },
);
