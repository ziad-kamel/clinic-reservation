import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { HERO_TEXT_MAX_LENGTH } from './clinic-hero-text.rules';

/** The manager's hero text form (D-356, D-357). Empty values mean the built-in text and colour. */
export class HeroTextDto {
  @ApiProperty({
    required: false,
    nullable: true,
    maxLength: HERO_TEXT_MAX_LENGTH,
    description: 'Arabic hero text. Wrap accent words in *stars*.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(HERO_TEXT_MAX_LENGTH * 4)
  textAr?: string | null;

  @ApiProperty({
    required: false,
    nullable: true,
    maxLength: HERO_TEXT_MAX_LENGTH,
    description: 'English hero text. Wrap accent words in *stars*.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(HERO_TEXT_MAX_LENGTH * 4)
  textEn?: string | null;

  @ApiProperty({
    required: false,
    nullable: true,
    example: '#ffffff',
    description: 'Text colour as #rrggbb. Empty for the built-in colour.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(7)
  color?: string | null;
}
