import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

interface UserBalanceRow {
  id: number;
  balance_cents: number;
}

interface CartCheckoutRow {
  game_id: number;
  price_cents: number;
}

@Injectable()
export class CheckoutService {
  constructor(private readonly database: DatabaseService) {}

  execute(userId: number) {
    const db = this.database.db;
    let inTransaction = false;

    try {
      db.exec('BEGIN IMMEDIATE');
      inTransaction = true;

      const user = db
        .prepare('SELECT id, balance_cents FROM users WHERE id = ?')
        .get(userId) as unknown as UserBalanceRow | undefined;

      if (!user) {
        db.exec('ROLLBACK');
        inTransaction = false;
        throw new NotFoundException('User not found');
      }

      const cartItems = db
        .prepare(
          `SELECT ci.game_id, g.price_cents
           FROM cart_items ci
           JOIN games g ON g.id = ci.game_id
           WHERE ci.user_id = ?
           ORDER BY ci.game_id ASC`,
        )
        .all(userId) as unknown as CartCheckoutRow[];

      if (cartItems.length === 0) {
        db.exec('ROLLBACK');
        inTransaction = false;
        throw new BadRequestException('Cart is empty');
      }

      const ownedStmt = db.prepare(
        'SELECT 1 FROM user_library WHERE user_id = ? AND game_id = ?',
      );
      for (const item of cartItems) {
        if (ownedStmt.get(userId, item.game_id)) {
          db.exec('ROLLBACK');
          inTransaction = false;
          throw new ConflictException(`Game ${item.game_id} already owned`);
        }
      }

      const totalPaid = cartItems.reduce(
        (sum, item) => sum + item.price_cents,
        0,
      );

      if (user.balance_cents < totalPaid) {
        db.exec('ROLLBACK');
        inTransaction = false;
        throw new UnprocessableEntityException('Insufficient balance');
      }

      const remainingBalance = user.balance_cents - totalPaid;

      db.prepare('UPDATE users SET balance_cents = ? WHERE id = ?').run(
        remainingBalance,
        userId,
      );

      const insertLibraryStmt = db.prepare(
        'INSERT INTO user_library (user_id, game_id, price_paid_cents) VALUES (?, ?, ?)',
      );
      for (const item of cartItems) {
        insertLibraryStmt.run(userId, item.game_id, item.price_cents);
      }

      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);

      db.exec('COMMIT');
      inTransaction = false;

      return {
        purchased_games: cartItems.map((item) => item.game_id),
        total_paid_cents: totalPaid,
        remaining_balance_cents: remainingBalance,
      };
    } catch (err) {
      if (inTransaction) {
        db.exec('ROLLBACK');
      }
      throw err;
    }
  }
}