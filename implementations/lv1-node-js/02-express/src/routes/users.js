import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';

export const usersRouter = Router();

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

export function parseIdParam(value) {
  if (!/^\d+$/.test(value)) {
    throw new HttpError(404, 'Route not found');
  }
  return Number(value);
}

usersRouter.get('/:id', (req, res) => {
  const userId = parseIdParam(req.params.id);
  const user = getUserStmt.get(userId);

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  res.status(200).json(user);
});

usersRouter.post('/:id/wallet', (req, res) => {
  const userId = parseIdParam(req.params.id);
  const amount = req.body?.amount_cents;

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new HttpError(400, 'amount_cents must be a positive integer');
  }

  const result = addBalanceStmt.run(amount, userId);
  if (result.changes === 0) {
    throw new HttpError(404, 'User not found');
  }

  const updatedUser = getUserStmt.get(userId);
  res.status(200).json(updatedUser);
});

usersRouter.get('/:id/library', (req, res) => {
  const userId = parseIdParam(req.params.id);
  const user = getUserStmt.get(userId);

  if (!user) {
    throw new HttpError(404, 'User not found');
  }

  const items = getLibraryStmt.all(userId);
  res.status(200).json({ items });
});