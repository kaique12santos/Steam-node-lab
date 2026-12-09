
import { db } from '../db.js';
import { HttpError, parseJsonBody, sendJson } from '../http-utils.js';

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

export function getUser(req, res, userId) {
  const user = getUserStmt.get(userId);
  if (!user) {
    throw new HttpError(404, 'User not found');
  }
  return sendJson(res, 200, user);
}

export async function addWalletBalance(req, res, userId) {
  const body = await parseJsonBody(req);
  const amount = body?.amount_cents;

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new HttpError(400, 'amount_cents must be a positive integer');
  }

  const result = addBalanceStmt.run(amount, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'User not found');
  }

  const updatedUser = getUserStmt.get(userId);
  return sendJson(res, 200, updatedUser);
}

export function getUserLibrary(req, res, userId) {
  const user = getUserStmt.get(userId);
  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const games = getLibraryStmt.all(userId);
  return sendJson(res, 200, { items: games });
}