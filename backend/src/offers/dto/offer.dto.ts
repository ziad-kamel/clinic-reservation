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

  @ApiProperty({
    required: false,
    description: 'Doctor visit and medicine offers: the offer type id from the marketer offer types (card 3).',
  })
  @IsOptional()
  @IsString()
  offerTypeId?: string;

  @ApiProperty({
    required: false,
    description: 'Offers whose type asks for the specialty: a JSON list of specialty ids (card 3).',
  })
  @IsOptional()
  @IsString()
  specialtyIds?: string;

  @ApiProperty({
    required: false,
    description:
      'Lab offers: "false" when the offer covers only the tests in labTestIds (card 12.13). Missing means all lab tests.',
  })
  @IsOptional()
  @IsString()
  allLabTests?: string;

  @ApiProperty({
    required: false,
    description: 'Lab offers: a JSON list of the lab test ids the offer covers (card 12.13).',
  })
  @IsOptional()
  @IsString()
  labTestIds?: string;
}
