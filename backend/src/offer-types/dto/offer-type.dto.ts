import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

/** An offer type form. The fields are checked in checkOfferTypeInput, which returns the message the marketer sees. */
export class OfferTypeDto {
  @ApiProperty({ enum: ['appointment', 'medicine'] })
  @IsString()
  kind!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  nameAr!: string;

  @ApiProperty({ maxLength: 80 })
  @IsString()
  nameEn!: string;

  @ApiProperty({ required: false, maxLength: 500 })
  @IsOptional()
  @IsString()
  infoAr?: string;

  @ApiProperty({ required: false, maxLength: 500 })
  @IsOptional()
  @IsString()
  infoEn?: string;

  @ApiProperty({ required: false, type: [String], description: 'Doctor visit types: the specialties covered' })
  @IsOptional()
  @IsArray()
  specialtyIds?: string[];

  @ApiProperty({ required: false, default: true, description: 'Show Book now on the patient site (doctor visits only)' })
  @IsOptional()
  @IsBoolean()
  bookNow?: boolean;

  @ApiProperty({ required: false, default: false, description: 'Doctor visit types: the marketer picks the specialty on each offer' })
  @IsOptional()
  @IsBoolean()
  askSpecialty?: boolean;
}
