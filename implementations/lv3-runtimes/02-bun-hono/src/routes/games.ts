import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db.js';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

const gamesQuerySchema = z.object({
  genre: z.string().min(1).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  onSale: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).default(20),
});

export const gamesRoutes = new Hono();

gamesRoutes.get('/games', (c) => {
  const parsed = gamesQuerySchema.safeParse({
    genre: c.req.query('genre') || undefined,
    maxPrice: c.req.query('maxPrice') || undefined,
    onSale: c.req.query('onSale') || undefined,
    page: c.req.query('page') || undefined,
    limit: c.req.query('limit') || undefined,
  });

  if (!parsed.success) {
    return c.json({ error: 'Invalid query parameters' }, 400);
  }

  const { genre, maxPrice, onSale, page } = parsed.data;
  const limit = Math.min(parsed.data.limit, 100);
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

  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM games ${whereClause}`)
    .get(...params) as unknown as { total: number };

  const data = db
    .prepare(
      `SELECT id, title, genre, price_cents, release_year, is_on_sale
       FROM games
       ${whereClause}
       ORDER BY id ASC
       LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as unknown as GameRow[];

  return c.json(
    {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
    200
  );
});