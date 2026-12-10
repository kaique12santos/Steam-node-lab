import { db } from '../db.js';
import { HttpError } from '../errors.js';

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

const walletBodySchema = {
  body: {
    type: 'object',
    required: ['amount_cents'],
    properties: {
      amount_cents: { type: 'integer', minimum: 1 },
    },
  },
};

export async function usersRoutes(app) {
  app.get('/:id', async (request) => {
    const userId = parseIdParam(request.params.id);
    const user = getUserStmt.get(userId);

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    return user;
  });

  app.post('/:id/wallet', { schema: walletBodySchema }, async (request) => {
    const userId = parseIdParam(request.params.id);
    const amount = request.body.amount_cents;

    const result = addBalanceStmt.run(amount, userId);
    if (result.changes === 0) {
      throw new HttpError(404, 'User not found');
    }

    return getUserStmt.get(userId);
  });

  app.get('/:id/library', async (request) => {
    const userId = parseIdParam(request.params.id);
    const user = getUserStmt.get(userId);

    if (!user) {
      throw new HttpError(404, 'User not found');
    }

    const items = getLibraryStmt.all(userId);
    return { items };
  });
}