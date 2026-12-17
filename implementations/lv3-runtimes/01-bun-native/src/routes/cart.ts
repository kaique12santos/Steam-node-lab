import { db } from '../db.ts';
import { json, noContent, readJsonBody } from '../http.ts';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

export function handleGetCart(userId: number): Response {
  const userExists = db.query('SELECT id FROM users WHERE id = ?').get(userId);
  if (!userExists) {
    return json({ error: 'User not found' }, 404);
  }

  const items = db
    .query(
      `SELECT ci.game_id, g.title, g.genre, g.price_cents, ci.added_at
       FROM cart_items ci
       JOIN games g ON g.id = ci.game_id
       WHERE ci.user_id = ?
       ORDER BY ci.added_at ASC`,
    )
    .all(userId) as CartItemRow[];

  const total_cents = items.reduce((acc, item) => acc + item.price_cents, 0);

  return json({ items, total_cents }, 200);
}

export async function handleAddCartItem(userId: number, req: Request): Promise<Response> {
  const body = await readJsonBody(req);
  const gameId = body?.game_id;

  if (typeof gameId !== 'number' || !Number.isInteger(gameId) || gameId <= 0) {
    return json({ error: 'Invalid game_id' }, 400);
  }

  const userExists = db.query('SELECT id FROM users WHERE id = ?').get(userId);
  if (!userExists) {
    return json({ error: 'User not found' }, 404);
  }

  const gameExists = db.query('SELECT id FROM games WHERE id = ?').get(gameId);
  if (!gameExists) {
    return json({ error: 'Game not found' }, 404);
  }

  const alreadyOwned = db
    .query('SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?')
    .get(userId, gameId);
  if (alreadyOwned) {
    return json({ error: 'Game already owned' }, 409);
  }

  const alreadyInCart = db
    .query('SELECT 1 FROM cart_items WHERE user_id = ? AND game_id = ?')
    .get(userId, gameId);
  if (alreadyInCart) {
    return json({ error: 'Game already in cart' }, 409);
  }

  db.query('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)').run(
    userId,
    gameId,
  );

  return json({ user_id: userId, game_id: gameId }, 201);
}

export function handleRemoveCartItem(userId: number, gameId: number): Response {
  const result = db
    .query('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
    .run(userId, gameId);

  if (result.changes === 0) {
    return json({ error: 'Item not found in cart' }, 404);
  }

  return noContent();
}
