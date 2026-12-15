import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { AddCartDto } from './dto/add-cart.dto';
import { CartService } from './cart.service';

@Controller('users/:id/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@Param('id', ParseIntPipe) id: number) {
    return this.cartService.getCart(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  addItem(@Param('id', ParseIntPipe) id: number, @Body() body: AddCartDto) {
    return this.cartService.addItem(id, body.game_id);
  }

  @Delete(':gameId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('gameId', ParseIntPipe) gameId: number,
  ) {
    this.cartService.removeItem(id, gameId);
  }
}