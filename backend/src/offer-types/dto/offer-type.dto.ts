import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

/** An offer type form. The fields are checked in checkOfferTypeInput, which returns the message the marketer sees. */
export class OfferTypeDto {
  @ApiProperty({ enum: ['appointment', 'medicine'] })
  @IsString()
  kind!: string;

  @ApiProperty({ required: false, description: 'Doctor visit types: the specialty' })
  @IsOptional()
  @IsString()
  specialtyId?: string;

  @ApiProperty({ required: false, maxLength: 80, description: 'Medicine types: name in Arabic' })
  @IsOptional()
  @IsString()
  nameAr?: string;

  @ApiProperty({ required: false, maxLength: 80, description: 'Medicine types: name in English' })
  @IsOptional()
  @IsString()
  nameEn?: string;

  @ApiProperty({ required: false, default: true, description: 'Doctor visit types: show Book now on the patient site' })
  @IsOptional()
  @IsBoolean()
  bookNow?: boolean;
}
