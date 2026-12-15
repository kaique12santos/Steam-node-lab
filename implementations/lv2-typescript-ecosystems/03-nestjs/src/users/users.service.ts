import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

interface UserRow {
  id: number;
  username: string;
  balance_cents: number;
  created_at: string;
}

interface LibraryItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_paid_cents: number;
  purchased_at: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly database: DatabaseService) {}

  findOne(id: number): UserRow {
    const user = this.database.db
      .prepare(
        'SELECT id, username, balance_cents, created_at FROM users WHERE id = ?',
      )
      .get(id) as unknown as UserRow | undefined;

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  addFunds(id: number, amountCents: number): UserRow {
    const updated = this.database.db
      .prepare(
        `UPDATE users
         SET balance_cents = balance_cents + ?
         WHERE id = ?
         RETURNING id, username, balance_cents, created_at`,
      )
      .get(amountCents, id) as unknown as UserRow | undefined;

    if (!updated) {
      throw new NotFoundException('User not found');
    }

    return updated;
  }

  getLibrary(id: number) {
    const userExists = this.database.db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get(id);

    if (!userExists) {
      throw new NotFoundException('User not found');
    }

    const items = this.database.db
      .prepare(
        `SELECT ul.game_id, g.title, g.genre, ul.price_paid_cents, ul.purchased_at
         FROM user_library ul
         JOIN games g ON g.id = ul.game_id
         WHERE ul.user_id = ?
         ORDER BY ul.purchased_at DESC`,
      )
      .all(id) as unknown as LibraryItemRow[];

    return { items };
  }
}