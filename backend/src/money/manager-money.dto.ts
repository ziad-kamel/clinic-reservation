import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, Matches } from 'class-validator';
import { MONEY_OUT_TYPE_ORDER } from './manager-money.rules';

/** A clinic-day range for the manager's money pages, both ends inclusive (YYYY-MM-DD). Defaults to today. */
export class MoneyRangeQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-10' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

/** A money out type, for the drill-down table. */
export class MoneyOutEntriesQueryDto extends MoneyRangeQueryDto {
  @ApiPropertyOptional({ enum: MONEY_OUT_TYPE_ORDER })
  @IsOptional()
  @IsIn(MONEY_OUT_TYPE_ORDER as unknown as string[])
  category?: string;
}
