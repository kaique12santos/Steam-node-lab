import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { WalletDto } from './dto/wallet.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Post(':id/wallet')
  @HttpCode(HttpStatus.OK)
  addFunds(@Param('id', ParseIntPipe) id: number, @Body() body: WalletDto) {
    return this.usersService.addFunds(id, body.amount_cents);
  }

  @Get(':id/library')
  getLibrary(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.getLibrary(id);
  }
}