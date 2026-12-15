import { Controller, Get, Query } from '@nestjs/common';
import { ListGamesDto } from './dto/list-games.dto';
import { GamesService } from './games.service';

@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get()
  findAll(@Query() query: ListGamesDto) {
    return this.gamesService.findAll(query);
  }
}