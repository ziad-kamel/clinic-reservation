import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString } from 'class-validator';

/**
 * The fields of an offer form. They arrive as multipart text, so the numbers and dates are parsed and checked
 * in the service (checkOfferInput), which returns the message the marketer sees.
 */
export class OfferFieldsDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  titleAr!: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  titleEn!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  descriptionAr!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  descriptionEn!: string;

  @ApiProperty({ description: 'Percent off, 1 to 90, at most 2 decimals', example: '20' })
  @IsString()
  discountPercent!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  startsAt!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  endsAt!: string;

  @ApiProperty({
    enum: ['appointment', 'lab_test', 'medicine'],
    required: false,
    description: 'What the offer is for. Missing means appointment (D-231)',
  })
  @IsOptional()
  @IsString()
  targetType?: string;
}
