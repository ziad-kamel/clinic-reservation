import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MAX_REASON_LENGTH, MONEY_OUT_CATEGORIES, type MoneyOutCategory } from './money-out.rules';

/** One money out entry typed by staff (card 14.3). The date is always today in the clinic's timezone. */
export class RecordMoneyOutDto {
  @ApiProperty({ enum: MONEY_OUT_CATEGORIES })
  @IsIn(MONEY_OUT_CATEGORIES as unknown as string[])
  category!: MoneyOutCategory;

  @ApiProperty({ example: 350, description: 'Amount in pounds (two decimals at most)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  amount!: number;

  @ApiPropertyOptional({ description: 'Required for "other"' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string;
}

/** Confirms the computed paycheck of one doctor for one clinic day (card 14.3, D-258). */
export class ConfirmDoctorPaycheckDto {
  @ApiProperty({ description: 'The doctor user id, as the paycheck list shows it' })
  @IsUUID()
  doctorUserId!: string;

  @ApiPropertyOptional({
    example: '2026-12-10',
    description: 'Clinic day, YYYY-MM-DD. Defaults to today.',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}

/** Other income typed in by staff (card 14.4). Patient and lab payments are not typed here. A reason says where it came from. */
export class RecordMoneyInDto {
  @ApiProperty({ example: 120, description: 'Amount in pounds (two decimals at most)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  amount!: number;

  @ApiProperty({ description: 'Where the money came from' })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_REASON_LENGTH)
  reason!: string;
}

/** The clinic day for the cash position, as YYYY-MM-DD in the clinic's timezone. Defaults to today. */
export class CashPositionQueryDto {
  @ApiPropertyOptional({ example: '2026-12-10' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}
