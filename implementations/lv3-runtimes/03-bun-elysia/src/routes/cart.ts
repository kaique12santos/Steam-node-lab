import { Elysia, t } from 'elysia';
import { db } from '../db.ts';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

export const cartRoutes = new Elysia()
  .get(
    '/users/:id/cart',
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
          `SELECT ci.game_id, g.title, g.genre, g.price_cents, ci.added_at
           FROM cart_items ci
           JOIN games g ON g.id = ci.game_id
           WHERE ci.user_id = ?
           ORDER BY ci.added_at ASC`,
        )
        .all(userId) as CartItemRow[];

      const total_cents = items.reduce((acc, item) => acc + item.price_cents, 0);

      return { items, total_cents };
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
    },
  )
  .post(
    '/users/:id/cart',
    ({ params, body, set }) => {
      const userId = Number(params.id);
      const { game_id } = body;

      const userExists = db
        .query('SELECT id FROM users WHERE id = ?')
        .get(userId);
      if (!userExists) {
        set.status = 404;
        return { error: 'User not found' };
      }

      const gameExists = db
        .query('SELECT id FROM games WHERE id = ?')
        .get(game_id);
      if (!gameExists) {
        set.status = 404;
        return { error: 'Game not found' };
      }

      const alreadyOwned = db
        .query('SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?')
        .get(userId, game_id);
      if (alreadyOwned) {
        set.status = 409;
        return { error: 'Game already owned' };
      }

      const alreadyInCart = db
        .query('SELECT 1 FROM cart_items WHERE user_id = ? AND game_id = ?')
        .get(userId, game_id);
      if (alreadyInCart) {
        set.status = 409;
        return { error: 'Game already in cart' };
      }

      db.query('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)').run(
        userId,
        game_id,
      );

      set.status = 201;
      return { user_id: userId, game_id };
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
      body: t.Object({
        game_id: t.Integer({ minimum: 1 }),
      }),
    },
  )
  .delete(
    '/users/:id/cart/:gameId',
    ({ params, set }) => {
      const userId = Number(params.id);
      const gameId = Number(params.gameId);

      const result = db
        .query('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
        .run(userId, gameId);

      if (result.changes === 0) {
        set.status = 404;
        return { error: 'Item not found in cart' };
      }

      return new Response(null, { status: 204 });
    },
    {
      params: t.Object({
        id: t.String({ pattern: '^[1-9]\\d*$' }),
        gameId: t.String({ pattern: '^[1-9]\\d*$' }),
      }),
    },
  );
