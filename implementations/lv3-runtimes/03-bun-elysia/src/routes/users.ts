import { Elysia, t } from 'elysia';
import { db } from '../db.ts';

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

export const usersRoutes = new Elysia()
  .get(
    '/users/:id',
    ({ params, set }) => {
      const userId = Number(params.id);
      const user = db
        .query(
          'SELECT id, username, balance_cents, created_at FROM users WHERE id = ?',
        )
        .get(userId) as UserRow | null;

      if (!user) {
        set.status = 404;
        return { error: 'User not found' };
      }

      return user;
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
    },
  )
  .post(
    '/users/:id/wallet',
    ({ params, body, set }) => {
      const userId = Number(params.id);
      const updated = db
        .query(
          `UPDATE users
           SET balance_cents = balance_cents + ?
           WHERE id = ?
           RETURNING id, username, balance_cents, created_at`,
        )
        .get(body.amount_cents, userId) as UserRow | null;

      if (!updated) {
        set.status = 404;
        return { error: 'User not found' };
      }

      return updated;
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
      body: t.Object({
        amount_cents: t.Integer({ minimum: 1 }),
      }),
    },
  )
  .get(
    '/users/:id/library',
    ({ params, set }) => {
      const userId = Number(params.id);
      const userExists = db
        .query('SELECT id FROM users WHERE id = ?')
        .get(userId);

      if (!userExists) {
        set.status = 404;
        return { error: 'User not found' };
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

      return { items };
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
    },
  );
