import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ListGamesDto } from './dto/list-games.dto';

interface GameRow {
  id: number;
  title: string;
  genre: string;
  price_cents: number;
  release_year: number;
  is_on_sale: number;
}

@Injectable()
export class GamesService {
  constructor(private readonly database: DatabaseService) {}

  findAll(query: ListGamesDto) {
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

    const { total } = this.database.db
      .prepare(`SELECT COUNT(*) AS total FROM games ${whereClause}`)
      .get(...params) as unknown as { total: number };

    const data = this.database.db
      .prepare(
        `SELECT id, title, genre, price_cents, release_year, is_on_sale
         FROM games
         ${whereClause}
         ORDER BY id ASC
         LIMIT ? OFFSET ?`,
      )
      .all(...params, limit, offset) as unknown as GameRow[];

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
}