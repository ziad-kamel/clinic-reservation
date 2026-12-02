import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsPositive, Max, Min } from 'class-validator';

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

  /** Price of one consultation (D-205). Omit to leave it unchanged; null clears it, so consultations stop. */
  @ApiPropertyOptional({
    nullable: true,
    minimum: 0.01,
    description: 'Price of one consultation, up to two decimals',
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  consultationPrice?: number | null;
}
