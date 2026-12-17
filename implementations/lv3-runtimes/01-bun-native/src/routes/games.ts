import { db } from '../db.ts';
import { json, parseNonNegativeInt, parsePositiveInt } from '../http.ts';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

export function handleListGames(url: URL): Response {
  const genre = url.searchParams.get('genre');
  const maxPriceParam = url.searchParams.get('maxPrice');
  const onSaleParam = url.searchParams.get('onSale');
  const pageParam = url.searchParams.get('page');
  const limitParam = url.searchParams.get('limit');

  let maxPrice: number | undefined;
  if (maxPriceParam !== null && maxPriceParam !== '') {
    const parsed = parseNonNegativeInt(maxPriceParam);
    if (parsed === null) return json({ error: 'Invalid maxPrice' }, 400);
    maxPrice = parsed;
  }

  let onSale: boolean | undefined;
  if (onSaleParam !== null && onSaleParam !== '') {
    if (onSaleParam !== 'true' && onSaleParam !== 'false') {
      return json({ error: 'Invalid onSale' }, 400);
    }
    onSale = onSaleParam === 'true';
  }

  let page = 1;
  if (pageParam !== null && pageParam !== '') {
    const parsed = parsePositiveInt(pageParam);
    if (parsed === null) return json({ error: 'Invalid page' }, 400);
    page = parsed;
  }

  let limit = 20;
  if (limitParam !== null && limitParam !== '') {
    const parsed = parsePositiveInt(limitParam);
    if (parsed === null) return json({ error: 'Invalid limit' }, 400);
    limit = Math.min(parsed, 100);
  }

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

  return json(
    {
      data,
      meta: {
        page,
        limit,
        total: countRow.total,
        totalPages: Math.ceil(countRow.total / limit),
      },
    },
    200,
  );
}
