import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { db } from '../db.js';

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

const UserIdParamsSchema = Type.Object({
  id: Type.Integer({ minimum: 1 }),
});

const UserSchema = Type.Object({
  id: Type.Integer(),
  username: Type.String(),
  balance_cents: Type.Integer(),
  created_at: Type.String(),
});

const ErrorSchema = Type.Object({
  error: Type.String(),
});

const WalletBodySchema = Type.Object({
  amount_cents: Type.Integer({ minimum: 1 }),
});

const LibraryResponseSchema = Type.Object({
  items: Type.Array(
    Type.Object({
      game_id: Type.Integer(),
      title: Type.String(),
      genre: Type.String(),
      price_paid_cents: Type.Integer(),
      purchased_at: Type.String(),
    })
  ),
});

export const usersRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/users/:id',
    {
      schema: {
        params: UserIdParamsSchema,
        response: {
          200: UserSchema,
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const user = db
        .prepare(
          'SELECT id, username, balance_cents, created_at FROM users WHERE id = ?'
        )
        .get(id) as unknown as UserRow | undefined;

      if (!user) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return user;
    }
  );

  app.post(
    '/users/:id/wallet',
    {
      schema: {
        params: UserIdParamsSchema,
        body: WalletBodySchema,
        response: {
          200: UserSchema,
          404: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const { amount_cents } = request.body;

      const updated = db
        .prepare(
          `UPDATE users
           SET balance_cents = balance_cents + ?
           WHERE id = ?
           RETURNING id, username, balance_cents, created_at`
        )
        .get(amount_cents, id) as unknown as UserRow | undefined;

      if (!updated) {
        return reply.code(404).send({ error: 'User not found' });
      }

      return updated;
    }
  );

  app.get(
    '/users/:id/library',
    {
      schema: {
        params: UserIdParamsSchema,
        response: {
          200: LibraryResponseSchema,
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
          `SELECT ul.game_id, g.title, g.genre, ul.price_paid_cents, ul.purchased_at
           FROM user_library ul
           JOIN games g ON g.id = ul.game_id
           WHERE ul.user_id = ?
           ORDER BY ul.purchased_at DESC`
        )
        .all(id) as unknown as LibraryItemRow[];

      return { items };
    }
  );
};