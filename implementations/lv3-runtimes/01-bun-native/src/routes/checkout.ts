import { db } from '../db.ts';
import { json } from '../http.ts';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CartCheckoutRow {
  game_id: number;
  price_cents: number;
}

export function handleCheckout(userId: number): Response {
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
      return json({ error: 'User not found' }, 404);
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
      return json({ error: 'Cart is empty' }, 400);
    }

    const ownedStmt = db.query(
      'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?',
    );
    for (const item of cartItems) {
      if (ownedStmt.get(userId, item.game_id)) {
        db.exec('ROLLBACK');
        inTransaction = false;
        return json({ error: `Game ${item.game_id} already owned` }, 409);
      }
    }

    const totalPaid = cartItems.reduce((sum, item) => sum + item.price_cents, 0);

    if (user.balance_cents < totalPaid) {
      db.exec('ROLLBACK');
      inTransaction = false;
      return json({ error: 'Insufficient balance' }, 422);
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

    return json(
      {
        purchased_games: cartItems.map((item) => item.game_id),
        total_paid_cents: totalPaid,
        remaining_balance_cents: remainingBalance,
      },
      201,
    );
  } catch (err) {
    if (inTransaction) {
      db.exec('ROLLBACK');
    }
    throw err;
  }
}
