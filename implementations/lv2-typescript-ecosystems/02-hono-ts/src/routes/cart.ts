import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

const positiveIntSchema = z.coerce.number().int().min(1);

const addCartBodySchema = z.object({
  game_id: z.number().int().min(1),
});

export const cartRoutes = new Hono();

cartRoutes.get('/users/:id/cart', (c) => {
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
      `SELECT ci.game_id, g.title, g.genre, g.price_cents, ci.added_at
       FROM cart_items ci
       JOIN games g ON g.id = ci.game_id
       WHERE ci.user_id = ?
       ORDER BY ci.added_at ASC`
    )
    .all(idParsed.data) as unknown as CartItemRow[];

  const total_cents = items.reduce((acc, item) => acc + item.price_cents, 0);

  return c.json({ items, total_cents }, 200);
});

cartRoutes.post('/users/:id/cart', async (c) => {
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

  const bodyParsed = addCartBodySchema.safeParse(rawBody);
  if (!bodyParsed.success) {
    return c.json({ error: 'Invalid game_id' }, 400);
  }

  const userId = idParsed.data;
  const { game_id } = bodyParsed.data;

  const userExists = db
    .prepare('SELECT id FROM users WHERE id = ?')
    .get(userId);
  if (!userExists) {
    return c.json({ error: 'User not found' }, 404);
  }

  const gameExists = db
    .prepare('SELECT id FROM games WHERE id = ?')
    .get(game_id);
  if (!gameExists) {
    return c.json({ error: 'Game not found' }, 404);
  }

  const alreadyOwned = db
    .prepare('SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?')
    .get(userId, game_id);
  if (alreadyOwned) {
    return c.json({ error: 'Game already owned' }, 409);
  }

  const alreadyInCart = db
    .prepare('SELECT 1 FROM cart_items WHERE user_id = ? AND game_id = ?')
    .get(userId, game_id);
  if (alreadyInCart) {
    return c.json({ error: 'Game already in cart' }, 409);
  }

  db.prepare('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)').run(
    userId,
    game_id
  );

  return c.json({ user_id: userId, game_id }, 201);
});

cartRoutes.delete('/users/:id/cart/:gameId', (c) => {
  const userIdParsed = positiveIntSchema.safeParse(c.req.param('id'));
  const gameIdParsed = positiveIntSchema.safeParse(c.req.param('gameId'));

  if (!userIdParsed.success || !gameIdParsed.success) {
    return c.json({ error: 'Invalid parameters' }, 400);
  }

  const result = db
    .prepare('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
    .run(userIdParsed.data, gameIdParsed.data);

  if (result.changes === 0) {
    return c.json({ error: 'Item not found in cart' }, 404);
  }

  return c.body(null, 204);
});