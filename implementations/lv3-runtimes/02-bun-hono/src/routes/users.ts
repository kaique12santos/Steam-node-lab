import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';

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

const positiveIntSchema = z.coerce.number().int().min(1);

const walletBodySchema = z.object({
  amount_cents: z.number().int().min(1),
});

export const usersRoutes = new Hono();

usersRoutes.get('/users/:id', (c) => {
  const idParsed = positiveIntSchema.safeParse(c.req.param('id'));
  if (!idParsed.success) {
    return c.json({ error: 'Invalid user id' }, 400);
  }

  const user = db
    .prepare(
      'SELECT id, username, balance_cents, created_at FROM users WHERE id = ?'
    )
    .get(idParsed.data) as unknown as UserRow | undefined;

  if (!user) {
    return c.json({ error: 'User not found' }, 404);
  }

  return c.json(user, 200);
});

usersRoutes.post('/users/:id/wallet', async (c) => {
  const idParsed = positiveIntSchema.safeParse(c.req.param('id'));
  if (!idParsed.success) {
    return c.json({ error: 'Invalid user id' }, 400);
  }

  let rawBody: unknown;
  try {
    rawBody = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const bodyParsed = walletBodySchema.safeParse(rawBody);
  if (!bodyParsed.success) {
    return c.json({ error: 'Invalid amount_cents' }, 400);
  }

  const updated = db
    .prepare(
      `UPDATE users
       SET balance_cents = balance_cents + ?
       WHERE id = ?
       RETURNING id, username, balance_cents, created_at`
    )
    .get(bodyParsed.data.amount_cents, idParsed.data) as unknown as
    | UserRow
    | undefined;

  if (!updated) {
    return c.json({ error: 'User not found' }, 404);
  }

  return c.json(updated, 200);
});

usersRoutes.get('/users/:id/library', (c) => {
  const idParsed = positiveIntSchema.safeParse(c.req.param('id'));
  if (!idParsed.success) {
    return c.json({ error: 'Invalid user id' }, 400);
  }

  const userExists = db
    .prepare('SELECT id FROM users WHERE id = ?')
    .get(idParsed.data);

  if (!userExists) {
    return c.json({ error: 'User not found' }, 404);
  }

  const items = db
    .prepare(
      `SELECT ul.game_id, g.title, g.genre, ul.price_paid_cents, ul.purchased_at
       FROM user_library ul
       JOIN games g ON g.id = ul.game_id
       WHERE ul.user_id = ?
       ORDER BY ul.purchased_at DESC`
    )
    .all(idParsed.data) as unknown as LibraryItemRow[];

  return c.json({ items }, 200);
});