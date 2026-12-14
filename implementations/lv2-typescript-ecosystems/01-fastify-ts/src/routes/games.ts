import { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { db } from '../db.js';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

const GameSchema = Type.Object({
  id: Type.Integer(),
  title: Type.String(),
  genre: Type.String(),
  price_cents: Type.Integer(),
  release_year: Type.Integer(),
  is_on_sale: Type.Integer(),
});

const GamesQuerySchema = Type.Object({
  genre: Type.Optional(Type.String()),
  maxPrice: Type.Optional(Type.Integer({ minimum: 0 })),
  onSale: Type.Optional(Type.Boolean()),
  page: Type.Optional(Type.Integer({ minimum: 1 })),
  limit: Type.Optional(Type.Integer({ minimum: 1 })),
});

const GamesResponseSchema = Type.Object({
  data: Type.Array(GameSchema),
  meta: Type.Object({
    page: Type.Integer(),
    limit: Type.Integer(),
    total: Type.Integer(),
    totalPages: Type.Integer(),
  }),
});

export const gamesRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/games',
    {
      schema: {
        querystring: GamesQuerySchema,
        response: {
          200: GamesResponseSchema,
        },
      },
    },
    async (request) => {
      const { genre, maxPrice, onSale } = request.query;
      const page = request.query.page ?? 1;
      const limit = Math.min(request.query.limit ?? 20, 100);
      const offset = (page - 1) * limit;

      const conditions: string[] = [];
      const params: (string | number)[] = [];

      if (genre) {
        conditions.push('genre = ?');
        params.push(genre);
      }

      if (maxPrice !== undefined) {
        conditions.push('price_cents <= ?');
        params.push(maxPrice);
      }

      if (onSale !== undefined) {
        conditions.push('is_on_sale = ?');
        params.push(onSale ? 1 : 0);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const countStmt = db.prepare(
        `SELECT COUNT(*) AS total FROM games ${whereClause}`
      );
      const { total } = countStmt.get(...params) as unknown as {
        total: number;
      };

      const listStmt = db.prepare(
        `SELECT id, title, genre, price_cents, release_year, is_on_sale
         FROM games
         ${whereClause}
         ORDER BY id ASC
         LIMIT ? OFFSET ?`
      );
      const data = listStmt.all(...params, limit, offset) as unknown as GameRow[];

      return {
        data,
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      };
    }
  );
};