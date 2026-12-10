import { db } from '../db.js';

const listGamesSchema = {
  response: {
    200: {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'integer' },
              title: { type: 'string' },
              genre: { type: 'string' },
              price_cents: { type: 'integer' },
              release_year: { type: 'integer' },
              is_on_sale: { type: 'integer' },
            },
          },
        },
        meta: {
          type: 'object',
          properties: {
            page: { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            totalPages: { type: 'integer' },
          },
        },
      },
    },
  },
};

export async function gamesRoutes(app) {
  app.get('/', { schema: listGamesSchema }, async (request) => {
    const { genre, maxPrice: maxPriceRaw, onSale: onSaleRaw } = request.query;

    const page = Math.max(1, Number.parseInt(request.query.page || '1', 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(request.query.limit || '20', 10) || 20)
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

    return {
      data,
      meta: { page, limit, total, totalPages },
    };
  });
}