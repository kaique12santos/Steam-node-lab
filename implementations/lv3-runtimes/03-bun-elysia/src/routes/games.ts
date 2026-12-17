import { Elysia, t } from 'elysia';
import { db } from '../db.ts';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

export const gamesRoutes = new Elysia().get(
  '/games',
  ({ query }) => {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (query.genre) {
      conditions.push('genre = ?');
      params.push(query.genre);
    }

    if (query.maxPrice !== undefined) {
      conditions.push('price_cents <= ?');
      params.push(query.maxPrice);
    }

    if (query.onSale !== undefined) {
      conditions.push('is_on_sale = ?');
      params.push(query.onSale === 'true' ? 1 : 0);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRow = db
      .query(`SELECT COUNT(*) AS total FROM games ${whereClause}`)
      .get(...params) as { total: number };

    const data = db
      .query(
        `SELECT id, title, genre, price_cents, release_year, is_on_sale
         FROM games
         ${whereClause}
         ORDER BY id ASC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as GameRow[];

    return {
      data,
      meta: {
        page,
        limit,
        total: countRow.total,
        totalPages: Math.ceil(countRow.total / limit),
      },
    };
  },
  {
    query: t.Object({
      genre: t.Optional(t.String()),
      maxPrice: t.Optional(t.Numeric({ minimum: 0 })),
      onSale: t.Optional(t.Union([t.Literal('true'), t.Literal('false')])),
      page: t.Optional(t.Numeric({ minimum: 1 })),
      limit: t.Optional(t.Numeric({ minimum: 1 })),
    }),
  },
);
