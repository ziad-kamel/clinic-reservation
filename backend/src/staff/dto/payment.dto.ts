import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive, Max } from 'class-validator';

/** The amount the patient hands over. Must cover the full price (D-207). */
export class RecordPaymentDto {
  @ApiProperty({ example: 400, description: 'Amount paid, in pounds (two decimals at most)' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  amountPaid!: number;
}
