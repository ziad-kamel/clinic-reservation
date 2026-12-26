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

  @ApiProperty({
    required: false,
    description: 'Doctor visit and lab offers: percent off, 1 to 90, at most 2 decimals. Ignored for a general type.',
    example: '20',
  })
  @IsOptional()
  @IsString()
  discountPercent?: string;
  @ApiProperty({
    required: false,
    description: 'Doctor visit offers of an amount type: the fixed amount off the price. Empty for percent offers.',
    example: '50',
  })
  @IsOptional()
  @IsString()
  discountAmount?: string;

  @ApiProperty({
    required: false,
    description: 'General offer types only: the price, above 0, at most 2 decimals.',
    example: '150',
  })
  @IsOptional()
  @IsString()
  price?: string;

  @ApiProperty({
    required: false,
    description: 'The offer type from /marketer/offer-types. Empty for lab offers and offers made without a type.',
  })
  @IsOptional()
  @IsString()
  offerTypeId?: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  startsAt!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  endsAt!: string;

  @ApiProperty({
    enum: ['appointment', 'general', 'lab_test', 'medicine'],
    required: false,
    description:
      'What the offer is for. Set by the offer type when offerTypeId is sent. Lab offers send lab_test. Missing means appointment (D-231)',
  })
  @IsOptional()
  @IsString()
  targetType?: string;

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

  @ApiProperty({
    required: false,
    enum: ['percent', 'price'],
    description:
      'Lab offers: "percent" (percent off each test, the default) or "price" (a typed price per test, one bundle, D-347).',
  })
  @IsOptional()
  @IsString()
  labPricing?: string;

  @ApiProperty({
    required: false,
    description:
      '"true" when only signed-in patients can book the offer; guests see it with a Log in to book button. Missing or "false" means everyone can book (26 Dec).',
  })
  @IsOptional()
  @IsString()
  loggedInOnly?: string;

  @ApiProperty({
    required: false,
    description:
      'Lab offers with labPricing "price": a JSON list of { labTestId, price } for each test in the bundle (D-347).',
  })
  @IsOptional()
  @IsString()
  labTestPrices?: string;
}
