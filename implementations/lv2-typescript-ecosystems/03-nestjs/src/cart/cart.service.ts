import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

interface CartItemRow {
  game_id: number;
  title: string;
  genre: string;
  price_cents: number;
  added_at: string;
}

@Injectable()
export class CartService {
  constructor(private readonly database: DatabaseService) {}

  getCart(userId: number) {
    const userExists = this.database.db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get(userId);

    if (!userExists) {
      throw new NotFoundException('User not found');
    }

    const items = this.database.db
      .prepare(
        `SELECT ci.game_id, g.title, g.genre, g.price_cents, ci.added_at
         FROM cart_items ci
         JOIN games g ON g.id = ci.game_id
         WHERE ci.user_id = ?
         ORDER BY ci.added_at ASC`,
      )
      .all(userId) as unknown as CartItemRow[];

    const total_cents = items.reduce((acc, item) => acc + item.price_cents, 0);

    return { items, total_cents };
  }

  addItem(userId: number, gameId: number) {
    const userExists = this.database.db
      .prepare('SELECT id FROM users WHERE id = ?')
      .get(userId);
    if (!userExists) {
      throw new NotFoundException('User not found');
    }

    const gameExists = this.database.db
      .prepare('SELECT id FROM games WHERE id = ?')
      .get(gameId);
    if (!gameExists) {
      throw new NotFoundException('Game not found');
    }

    const alreadyOwned = this.database.db
      .prepare('SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?')
      .get(userId, gameId);
    if (alreadyOwned) {
      throw new ConflictException('Game already owned');
    }

    const alreadyInCart = this.database.db
      .prepare('SELECT 1 FROM cart_items WHERE user_id = ? AND game_id = ?')
      .get(userId, gameId);
    if (alreadyInCart) {
      throw new ConflictException('Game already in cart');
    }

    this.database.db
      .prepare('INSERT INTO cart_items (user_id, game_id) VALUES (?, ?)')
      .run(userId, gameId);

    return { user_id: userId, game_id: gameId };
  }

  removeItem(userId: number, gameId: number) {
    const result = this.database.db
      .prepare('DELETE FROM cart_items WHERE user_id = ? AND game_id = ?')
      .run(userId, gameId);

    if (result.changes === 0) {
      throw new NotFoundException('Item not found in cart');
    }
  }
}