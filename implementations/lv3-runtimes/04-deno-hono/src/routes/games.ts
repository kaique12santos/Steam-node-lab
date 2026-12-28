import { Hono } from 'hono';
import { db } from '../db.ts';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

export const gamesRoutes = new Hono();

gamesRoutes.get('/', (c) => {
  const genre = c.req.query('genre');
  const maxPriceRaw = c.req.query('maxPrice');
  const onSaleRaw = c.req.query('onSale');

  const page = Math.max(1, Number.parseInt(c.req.query('page') || '1', 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(c.req.query('limit') || '20', 10) || 20)
  );
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const values: (string | number)[] = [];

  if (genre && genre.length > 0) {
    conditions.push('genre = ?');
    values.push(genre);
  }

  if (maxPriceRaw && maxPriceRaw !== '') {
    const maxPrice = Number.parseInt(maxPriceRaw, 10);
    if (!Number.isNaN(maxPrice)) {
      conditions.push('price_cents <= ?');
      values.push(maxPrice);
    }
  }

  if (onSaleRaw === 'true' || onSaleRaw === 'false') {
    conditions.push('is_on_sale = ?');
    values.push(onSaleRaw === 'true' ? 1 : 0);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM games ${whereClause}`)
    .get(...values) as { total: number };

  const data = db
    .prepare(`
      SELECT id, title, genre, price_cents, release_year, is_on_sale
      FROM games
      ${whereClause}
      ORDER BY id ASC
      LIMIT ? OFFSET ?
    `)
    .all(...values, limit, offset) as unknown as GameRow[];

  const total = countRow.total;
  const totalPages = Math.ceil(total / limit);

  return c.json({
    data,
    meta: { page, limit, total, totalPages },
  });
});
