import { IsInt, Min } from 'class-validator';

export class AddCartDto {
  @IsInt()
  @Min(1)
  game_id: number;
}