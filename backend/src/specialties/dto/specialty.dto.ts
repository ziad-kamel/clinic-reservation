import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

/** Used for create and update. Both names are required, in Arabic and English (FR-A2). */
export class SpecialtyDto {
  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameAr!: string;

  @ApiProperty({ minLength: 2, maxLength: 120 })
  @IsString()
  @Length(2, 120)
  nameEn!: string;
}
