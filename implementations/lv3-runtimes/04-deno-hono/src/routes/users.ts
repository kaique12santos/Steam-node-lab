import { Hono } from 'hono';
import { db } from '../db.ts';
import { HttpError } from '../errors.ts';

interface UserRow {
  id: number;
  username: string;
  balance_cents: number;
  created_at: string;
}

const getUserStmt = db.prepare(`
  SELECT id, username, balance_cents, created_at
  FROM users
  WHERE id = ?
`);

const addBalanceStmt = db.prepare(`
  UPDATE users
  SET balance_cents = balance_cents + ?
  WHERE id = ?
`);

const getLibraryStmt = db.prepare(`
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
`);

export function parseIdParam(value: string | undefined): number {
  if (!value || !/^\d+$/.test(value)) {
    throw new HttpError(404, 'Route not found');
  }
  return Number(value);
}

export const usersRoutes = new Hono();

usersRoutes.get('/:id', (c) => {
  const userId = parseIdParam(c.req.param('id'));
  const user = getUserStmt.get(userId) as UserRow | undefined;

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  return c.json(user);
});

usersRoutes.post('/:id/wallet', async (c) => {
  const userId = parseIdParam(c.req.param('id'));

  let body: { amount_cents?: unknown };
  try {
    body = await c.req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }

  const amount = body?.amount_cents;
  if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) {
    throw new HttpError(400, 'amount_cents must be a positive integer');
  }

  const result = addBalanceStmt.run(amount, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'User not found');
  }

  const updated = getUserStmt.get(userId) as UserRow;
  return c.json(updated);
});

usersRoutes.get('/:id/library', (c) => {
  const userId = parseIdParam(c.req.param('id'));
  const user = getUserStmt.get(userId) as UserRow | undefined;

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const items = getLibraryStmt.all(userId);
  return c.json({ items });
});
