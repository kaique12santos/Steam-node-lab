import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { CheckoutService } from './checkout.service';

@Controller('users/:id/checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  execute(@Param('id', ParseIntPipe) id: number) {
    return this.checkoutService.execute(id);
  }
}