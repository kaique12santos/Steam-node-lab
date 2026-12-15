import { IsInt, Min } from 'class-validator';

export class WalletDto {
  @IsInt()
  @Min(1)
  amount_cents: number;
}