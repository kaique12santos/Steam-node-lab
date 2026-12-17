import { db } from '../db.ts';
import { json, readJsonBody } from '../http.ts';

interface UserRow {
  id: number;
  username: string;
  balance_cents: number;
  created_at: string;
}

interface LibraryItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_paid_cents: number;
  purchased_at: string;
}

export function handleGetUser(userId: number): Response {
  const user = db
    .query('SELECT id, username, balance_cents, created_at FROM users WHERE id = ?')
    .get(userId) as UserRow | null;

  if (!user) {
    return json({ error: 'User not found' }, 404);
  }

  return json(user, 200);
}

export async function handleAddFunds(userId: number, req: Request): Promise<Response> {
  const body = await readJsonBody(req);
  const amount = body?.amount_cents;

  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    return json({ error: 'Invalid amount_cents' }, 400);
  }

  const updated = db
    .query(
      `UPDATE users
       SET balance_cents = balance_cents + ?
       WHERE id = ?
       RETURNING id, username, balance_cents, created_at`,
    )
    .get(amount, userId) as UserRow | null;

  if (!updated) {
    return json({ error: 'User not found' }, 404);
  }

  return json(updated, 200);
}

export function handleGetLibrary(userId: number): Response {
  const userExists = db.query('SELECT id FROM users WHERE id = ?').get(userId);
  if (!userExists) {
    return json({ error: 'User not found' }, 404);
  }

  const items = db
    .query(
      `SELECT ul.game_id, g.title, g.genre, ul.price_paid_cents, ul.purchased_at
       FROM user_library ul
       JOIN games g ON g.id = ul.game_id
       WHERE ul.user_id = ?
       ORDER BY ul.purchased_at DESC`,
    )
    .all(userId) as LibraryItemRow[];

  return json({ items }, 200);
}
