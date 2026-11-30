import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNumber, IsPositive, Max, Min } from 'class-validator';

/** What a doctor sets for themselves (D-41). Price is in the clinic currency, slot length in minutes. */
export class UpdateDoctorProfileDto {
  @ApiProperty({ minimum: 0.01, description: 'Price of one visit, up to two decimals' })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  price!: number;

  @ApiProperty({ minimum: 5, maximum: 120, description: 'Length of one slot in minutes' })
  @IsInt()
  @Min(5)
  @Max(120)
  slotMinutes!: number;
}
