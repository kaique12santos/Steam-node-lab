import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { db } from '../db.js';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CartCheckoutRow {
  game_id: number;
  price_cents: number;
}

const UserIdParamsSchema = Type.Object({
  id: Type.Integer({ minimum: 1 }),
});

const ErrorSchema = Type.Object({
  error: Type.String(),
});

const CheckoutResponseSchema = Type.Object({
  purchased_games: Type.Array(Type.Integer()),
  total_paid_cents: Type.Integer(),
  remaining_balance_cents: Type.Integer(),
});

export const checkoutRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.post(
    '/users/:id/checkout',
    {
      schema: {
        params: UserIdParamsSchema,
        response: {
          201: CheckoutResponseSchema,
          400: ErrorSchema,
          404: ErrorSchema,
          409: ErrorSchema,
          422: ErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      let inTransaction = false;

      try {
        db.exec('BEGIN IMMEDIATE');
        inTransaction = true;

        const user = db
          .prepare('SELECT id, balance_cents FROM users WHERE id = ?')
          .get(id) as unknown as UserBalanceRow | undefined;

        if (!user) {
          db.exec('ROLLBACK');
          inTransaction = false;
          return reply.code(404).send({ error: 'User not found' });
        }

        const cartItems = db
          .prepare(
            `SELECT ci.game_id, g.price_cents
             FROM cart_items ci
             JOIN games g ON g.id = ci.game_id
             WHERE ci.user_id = ?
             ORDER BY ci.game_id ASC`
          )
          .all(id) as unknown as CartCheckoutRow[];

        if (cartItems.length === 0) {
          db.exec('ROLLBACK');
          inTransaction = false;
          return reply.code(400).send({ error: 'Cart is empty' });
        }

        const ownedStmt = db.prepare(
          'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?'
        );
        for (const item of cartItems) {
          if (ownedStmt.get(id, item.game_id)) {
            db.exec('ROLLBACK');
            inTransaction = false;
            return reply
              .code(409)
              .send({ error: `Game ${item.game_id} already owned` });
          }
        }

        const totalPaid = cartItems.reduce(
          (sum, item) => sum + item.price_cents,
          0
        );

        if (user.balance_cents < totalPaid) {
          db.exec('ROLLBACK');
          inTransaction = false;
          return reply.code(422).send({ error: 'Insufficient balance' });
        }

        const remainingBalance = user.balance_cents - totalPaid;

        db.prepare('UPDATE users SET balance_cents = ? WHERE id = ?').run(
          remainingBalance,
          id
        );

        const insertLibraryStmt = db.prepare(
          'INSERT INTO user_library (user_id, game_id, price_paid_cents) VALUES (?, ?, ?)'
        );
        for (const item of cartItems) {
          insertLibraryStmt.run(id, item.game_id, item.price_cents);
        }

        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(id);

        db.exec('COMMIT');
        inTransaction = false;

        return reply.code(201).send({
          purchased_games: cartItems.map((item) => item.game_id),
          total_paid_cents: totalPaid,
          remaining_balance_cents: remainingBalance,
        });
      } catch (err) {
        if (inTransaction) {
          db.exec('ROLLBACK');
        }
        throw err;
      }
    }
  );
};