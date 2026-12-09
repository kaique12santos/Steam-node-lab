import { db } from '../db.js';
import { sendJson } from '../http-utils.js';

export function listGames(req, res, url) {
  const params = url.searchParams;

  const genre = params.get('genre');
  const maxPriceRaw = params.get('maxPrice');
  const onSaleRaw = params.get('onSale');

  const page = Math.max(1, Number.parseInt(params.get('page') || '1', 10) || 1);
  const limit = Math.min(
    100,
    Math.max(1, Number.parseInt(params.get('limit') || '20', 10) || 20)
  );
  const offset = (page - 1) * limit;

  const conditions = [];
  const values = [];

  if (genre) {
    conditions.push('genre = ?');
    values.push(genre);
  }

  if (maxPriceRaw !== null && maxPriceRaw !== '') {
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

  const countStmt = db.prepare(`SELECT COUNT(*) AS total FROM games ${whereClause}`);
  const { total } = countStmt.get(...values);

  const dataStmt = db.prepare(`
    SELECT id, title, genre, price_cents, release_year, is_on_sale
    FROM games
    ${whereClause}
    ORDER BY id ASC
    LIMIT ? OFFSET ?
  `);

  const data = dataStmt.all(...values, limit, offset);
  const totalPages = Math.ceil(total / limit);

  return sendJson(res, 200, {
    data,
    meta: { page, limit, total, totalPages },
  });
}