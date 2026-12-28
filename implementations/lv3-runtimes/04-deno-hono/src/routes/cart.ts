import { Hono } from 'hono';
import { db } from '../db.ts';
import { HttpError } from '../errors.ts';
import { parseIdParam } from './users.ts';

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

const userExistsStmt = db.prepare('SELECT id FROM users WHERE id = ?');
const gameExistsStmt = db.prepare('SELECT id, title, price_cents FROM games WHERE id = ?');
const ownsGameStmt = db.prepare(
  'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?'
);

const getCartItemsStmt = db.prepare(`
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
`);

const insertCartItemStmt = db.prepare(`
  INSERT INTO cart_items (user_id, game_id)
  VALUES (?, ?)
`);

const deleteCartItemStmt = db.prepare(`
  DELETE FROM cart_items
  WHERE user_id = ? AND game_id = ?
`);

export const cartRoutes = new Hono();

cartRoutes.get('/', (c) => {
  const userId = parseIdParam(c.req.param('id'));

  if (!userExistsStmt.get(userId)) {
    throw new HttpError(404, 'User not found');
  }

  const items = getCartItemsStmt.all(userId) as unknown as CartItemRow[];
  const total_cents = items.reduce((sum, item) => sum + item.price_cents, 0);

  return c.json({ items, total_cents });
});

cartRoutes.post('/', async (c) => {
  const userId = parseIdParam(c.req.param('id'));

  let body: { game_id?: unknown };
  try {
    body = await c.req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }

  const gameId = body?.game_id;
  if (typeof gameId !== 'number' || !Number.isInteger(gameId) || gameId <= 0) {
    throw new HttpError(400, 'game_id must be a positive integer');
  }

  if (!userExistsStmt.get(userId)) {
    throw new HttpError(404, 'User not found');
  }

  const game = gameExistsStmt.get(gameId) as GameBasicRow | undefined;
  if (!game) {
    throw new HttpError(404, 'Game not found');
  }

  if (ownsGameStmt.get(userId, gameId)) {
    throw new HttpError(409, 'User already owns this game');
  }

  try {
    insertCartItemStmt.run(userId, gameId);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE') || message.includes('PRIMARY KEY')) {
      throw new HttpError(409, 'Game is already in cart');
    }
    throw err;
  }

  return c.json(
    {
      user_id: userId,
      game_id: game.id,
      title: game.title,
      price_cents: game.price_cents,
    },
    201
  );
});

cartRoutes.delete('/:gameId', (c) => {
  const userId = parseIdParam(c.req.param('id'));
  const gameId = parseIdParam(c.req.param('gameId'));

  const result = deleteCartItemStmt.run(userId, gameId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Item not found in cart');
  }

  return c.body(null, 204);
});
