import { Router } from 'express';
import { db } from '../db.js';

export const gamesRouter = Router();

gamesRouter.get('/', (req, res) => {
  const { genre, maxPrice: maxPriceRaw, onSale: onSaleRaw } = req.query;

  const page = Math.max(1, Number.parseInt(req.query.page || '1', 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(req.query.limit || '20', 10) || 20)
  );
  const offset = (page - 1) * limit;

  const conditions = [];
  const values = [];

  if (typeof genre === 'string' && genre.length > 0) {
    conditions.push('genre = ?');
    values.push(genre);
  }

  if (typeof maxPriceRaw === 'string' && maxPriceRaw !== '') {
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

  const { total } = db
    .prepare(`SELECT COUNT(*) AS total FROM games ${whereClause}`)
    .get(...values);

  const data = db
    .prepare(`
      SELECT id, title, genre, price_cents, release_year, is_on_sale
      FROM games
      ${whereClause}
      ORDER BY id ASC
      LIMIT ? OFFSET ?
    `)
    .all(...values, limit, offset);

  const totalPages = Math.ceil(total / limit);

  res.status(200).json({
    data,
    meta: { page, limit, total, totalPages },
  });
});