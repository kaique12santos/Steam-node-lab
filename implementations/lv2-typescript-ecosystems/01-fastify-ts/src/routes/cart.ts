import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { db } from '../db.js';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

const UserIdParamsSchema = Type.Object({
  id: Type.Integer({ minimum: 1 }),
});

const CartDeleteParamsSchema = Type.Object({
  id: Type.Integer({ minimum: 1 }),
  gameId: Type.Integer({ minimum: 1 }),
});

const AddCartBodySchema = Type.Object({
  game_id: Type.Integer({ minimum: 1 }),
});

const ErrorSchema = Type.Object({
  error: Type.String(),
});

const CartResponseSchema = Type.Object({
  items: Type.Array(
    Type.Object({
      game_id: Type.Integer(),
      title: Type.String(),
      genre: Type.String(),
      price_cents: Type.Integer(),
      added_at: Type.String(),
    })
  ),
  total_cents: Type.Integer(),
});

const CartCreatedSchema = Type.Object({
  user_id: Type.Integer(),
  game_id: Type.Integer(),
});

export const cartRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/users/:id/cart',
    {
      schema: {
        params: UserIdParamsSchema,
        response: {
          200: CartResponseSchema,
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;

      const userExists = db
        .prepare('SELECT id FROM users WHERE id = ?')
        .get(id);

      if (!userExists) {
        return reply.code(404).send({ error: 'User not found' });
      }

      const items = db
        .prepare(
          `SELECT ci.game_id, g.title, g.genre, g.price_cents, ci.added_at
           FROM cart_items ci
           JOIN games g ON g.id = ci.game_id
           WHERE ci.user_id = ?
           ORDER BY ci.added_at ASC`
        )
        .all(id) as unknown as CartItemRow[];

      const total_cents = items.reduce((acc, item) => acc + item.price_cents, 0);

      return { items, total_cents };
    }
  );

  app.post(
    '/users/:id/cart',
    {
      schema: {
        params: UserIdParamsSchema,
        body: AddCartBodySchema,
        response: {
          201: CartCreatedSchema,
          404: ErrorSchema,
          409: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const { game_id } = request.body;

      const userExists = db
        .prepare('SELECT id FROM users WHERE id = ?')
        .get(id);
      if (!userExists) {
        return reply.code(404).send({ error: 'User not found' });
      }

      const gameExists = db
        .prepare('SELECT id FROM games WHERE id = ?')
        .get(game_id);
      if (!gameExists) {
        return reply.code(404).send({ error: 'Game not found' });
      }

      const alreadyOwned = db
        .prepare(
          'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?'
        )
        .get(id, game_id);
      if (alreadyOwned) {
        return reply.code(409).send({ error: 'Game already owned' });
      }

      const alreadyInCart = db
        .prepare('SELECT 1 FROM cart_items WHERE user_id = ? AND game_id = ?')
        .get(id, game_id);
      if (alreadyInCart) {
        return reply.code(409).send({ error: 'Game already in cart' });
      }

      db.prepare('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)').run(
        id,
        game_id
      );

      return reply.code(201).send({ user_id: id, game_id });
    }
  );

  app.delete(
    '/users/:id/cart/:gameId',
    {
      schema: {
        params: CartDeleteParamsSchema,
        response: {
          204: Type.Null(),
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, gameId } = request.params;

      const result = db
        .prepare('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
        .run(id, gameId);

      if (result.changes === 0) {
        return reply.code(404).send({ error: 'Item not found in cart' });
      }

      return reply.code(204).send(null);
    }
  );
};