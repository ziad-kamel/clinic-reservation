import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

/**
 * The fields of an offer type form (card 3). The names and the specialty are checked in checkOfferTypeInput, which
 * returns the message the marketer sees.
 */
export class OfferTypeFieldsDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  nameAr!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  nameEn!: string;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'The one specialization this type belongs to. Empty makes a general type (price, no discount).',
  })
  @IsOptional()
  @IsString()
  specialtyId?: string | null;

  @ApiProperty({
    required: false,
    default: true,
    description: 'Doctor visit types: show a Book now button on the patient dashboard. Other types never do.',
  })
  @IsOptional()
  @IsBoolean()
  bookNow?: boolean;

  @ApiProperty({
    required: false,
    enum: ['percent', 'amount'],
    default: 'percent',
    description: 'Doctor visit types: percent off the price, or a fixed amount off it. Cannot change once the type has offers.',
  })
  @IsOptional()
  @IsIn(['percent', 'amount'])
  discountMode?: 'percent' | 'amount';
}
