import { Module } from '@nestjs/common';
import { CartController } from './cart/cart.controller';
import { CartService } from './cart/cart.service';
import { CheckoutController } from './checkout/checkout.controller';
import { CheckoutService } from './checkout/checkout.service';
import { DatabaseModule } from './database/database.module';
import { GamesController } from './games/games.controller';
import { GamesService } from './games/games.service';
import { HealthController } from './health/health.controller';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({
  imports: [DatabaseModule],
  controllers: [
    HealthController,
    GamesController,
    UsersController,
    CartController,
    CheckoutController,
  ],
  providers: [GamesService, UsersService, CartService, CheckoutService],
})
export class AppModule {}