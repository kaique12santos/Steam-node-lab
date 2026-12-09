import { db } from '../db.js';
import { HttpError, parseJsonBody, sendJson, sendNoContent } from '../http-utils.js';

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

export function getCart(req, res, userId) {
  if (!userExistsStmt.get(userId)) {
    throw new HttpError(404, 'User not found');
  }

  const items = getCartItemsStmt.all(userId);
  const total_cents = items.reduce((sum, item) => sum + item.price_cents, 0);

  return sendJson(res, 200, { items, total_cents });
}

export async function addToCart(req, res, userId) {
  const body = await parseJsonBody(req);
  const gameId = body?.game_id;

  if (!Number.isInteger(gameId) || gameId <= 0) {
    throw new HttpError(400, 'game_id must be a positive integer');
  }

  if (!userExistsStmt.get(userId)) {
    throw new HttpError(404, 'User not found');
  }

  const game = gameExistsStmt.get(gameId);
  if (!game) {
    throw new HttpError(404, 'Game not found');
  }

  if (ownsGameStmt.get(userId, gameId)) {
    throw new HttpError(409, 'User already owns this game');
  }

  try {
    insertCartItemStmt.run(userId, gameId);
  } catch (err) {
    if (err.message?.includes('UNIQUE') || err.message?.includes('PRIMARY KEY')) {
      throw new HttpError(409, 'Game is already in cart');
    }
    throw err;
  }

  return sendJson(res, 201, {
    user_id: userId,
    game_id: game.id,
    title: game.title,
    price_cents: game.price_cents,
  });
}

export function removeFromCart(req, res, userId, gameId) {
  const result = deleteCartItemStmt.run(userId, gameId);
  if (result.changes === 0) {
    throw new HttpError(404, 'Item not found in cart');
  }
  return sendNoContent(res);
}
