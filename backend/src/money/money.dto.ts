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
